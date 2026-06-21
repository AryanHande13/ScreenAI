import express from 'express';
import multer from 'multer';
import pdfParse from 'pdf-parse';
import crypto from 'crypto';
import Candidate from '../models/Candidate.js';
import Job from '../models/Job.js';
import { protect } from '../middleware/authMiddleware.js';
import { generateEmbedding } from '../services/gemini.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// Cosine Similarity Helper
function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || !vecA.length || !vecB.length || vecA.length !== vecB.length) {
    return 0;
  }
  let dotProduct = 0.0;
  let normA = 0.0;
  let normB = 0.0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

// @desc    Invite a new candidate manually
// @route   POST /api/candidates/invite
// @access  Private
router.post('/invite', protect, async (req, res) => {
  const { name, email, jobId } = req.body;

  if (!name || !email || !jobId) {
    return res.status(400).json({ message: 'Name, email and jobId are required' });
  }

  try {
    const jobExists = await Job.findById(jobId);
    if (!jobExists) {
      return res.status(404).json({ message: 'Job not found' });
    }

    // Generate unique exam access token
    const testToken = crypto.randomBytes(16).toString('hex');

    const candidate = await Candidate.create({
      name,
      email,
      job: jobId,
      testToken,
      status: 'invited'
    });

    res.status(201).json(candidate);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Candidate has already applied to this job' });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Upload resume, parse text, generate embedding, and match candidate
// @route   POST /api/candidates/upload-resume
// @access  Private
router.post('/upload-resume', protect, upload.single('resume'), async (req, res) => {
  const { name, email, jobId } = req.body;

  if (!req.file) {
    return res.status(400).json({ message: 'Please upload a PDF resume' });
  }
  if (!name || !email || !jobId) {
    return res.status(400).json({ message: 'Name, email, and jobId are required' });
  }

  try {
    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }

    // 1. Parse PDF text
    console.log(`Parsing PDF file for: ${name}`);
    const pdfData = await pdfParse(req.file.buffer);
    const resumeText = pdfData.text;

    // 2. Generate Embedding of Resume Text
    console.log(`Generating embedding for candidate resume: ${name}`);
    const resumeEmbedding = await generateEmbedding(resumeText);

    // 3. Create candidate with resume text & embedding
    const testToken = crypto.randomBytes(16).toString('hex');
    const candidate = await Candidate.create({
      name,
      email,
      job: jobId,
      resumeText,
      resumeEmbedding,
      testToken,
      status: 'invited'
    });

    res.status(201).json(candidate);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Candidate has already applied to this job' });
    }
    console.error("Error matching resume:", error);
    res.status(500).json({ message: 'Server error parsing resume', error: error.message });
  }
});

// @desc    Get candidates for a job sorted by semantic vector match similarity
// @route   GET /api/candidates/job/:jobId
// @access  Private
router.get('/job/:jobId', protect, async (req, res) => {
  try {
    const job = await Job.findById(req.params.jobId);
    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }

    // Fetch all candidates for this job
    const candidates = await Candidate.find({ job: req.params.jobId }).lean();

    // Map through candidates and calculate semantic similarity score
    const scoredCandidates = candidates.map(candidate => {
      let score = 0;
      if (candidate.resumeEmbedding && candidate.resumeEmbedding.length > 0 && job.descriptionEmbedding && job.descriptionEmbedding.length > 0) {
        score = cosineSimilarity(candidate.resumeEmbedding, job.descriptionEmbedding);
      }
      return {
        ...candidate,
        matchScore: Math.round(score * 100) // Express as percentage 0-100
      };
    });

    // Sort by match score in descending order
    scoredCandidates.sort((a, b) => b.matchScore - a.matchScore);

    res.json(scoredCandidates);
  } catch (error) {
    console.error("Error retrieving candidates:", error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

export default router;

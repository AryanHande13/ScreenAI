import express from 'express';
import Job from '../models/Job.js';
import { protect } from '../middleware/authMiddleware.js';
import { generateEmbedding, generateCodingTest } from '../services/gemini.js';

const router = express.Router();

// @desc    Create a new job and trigger AI question/embedding generation
// @route   POST /api/jobs
// @access  Private
router.post('/', protect, async (req, res) => {
  const { title, description } = req.body;
  
  if (!title || !description) {
    return res.status(400).json({ message: 'Title and description are required' });
  }

  try {
    // 1. Generate text embedding for job description (for semantic matching later)
    console.log(`Generating embedding for job: ${title}`);
    const embedding = await generateEmbedding(description);

    // 2. Generate coding assessment via Gemini
    console.log(`Generating AI test challenges for job: ${title}`);
    const questions = await generateCodingTest(title, description);

    // 3. Save to database
    const job = await Job.create({
      title,
      description,
      descriptionEmbedding: embedding,
      recruiter: req.user._id,
      questions
    });

    res.status(201).json(job);
  } catch (error) {
    console.error("Error creating job:", error);
    res.status(500).json({ message: 'Error processing job creation', error: error.message });
  }
});

// @desc    Get all jobs for logged-in recruiter
// @route   GET /api/jobs
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const jobs = await Job.find({ recruiter: req.user._id }).sort({ createdAt: -1 });
    res.json(jobs);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Get a single job details
// @route   GET /api/jobs/:id
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const job = await Job.findOne({ _id: req.params.id, recruiter: req.user._id });
    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }
    res.json(job);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

export default router;

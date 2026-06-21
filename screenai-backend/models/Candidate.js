import mongoose from 'mongoose';
import { LocalCandidate } from './LocalDB.js';

const proctorLogSchema = new mongoose.Schema({
  eventType: {
    type: String,
    enum: ['tab-switch', 'paste-attempt', 'dev-tools', 'focus-lost'],
    required: true
  },
  timestamp: { type: Date, default: Date.now },
  details: { type: String, default: '' }
});

const submissionSchema = new mongoose.Schema({
  questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
  code: { type: String, required: true },
  language: { type: String, required: true },
  passedCases: { type: Number, default: 0 },
  totalCases: { type: Number, default: 0 }
});

const aiReportSchema = new mongoose.Schema({
  score: { type: Number, default: 0 },
  feedback: { type: String, default: '' },
  cheatingFlagged: { type: Boolean, default: false },
  analysis: {
    complexity: { type: String, default: '' },
    accuracy: { type: String, default: '' },
    styling: { type: String, default: '' }
  }
});

const candidateSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    resumeText: {
      type: String,
      default: ''
    },
    resumeEmbedding: {
      type: [Number],
      default: []
    },
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
    },
    status: {
      type: String,
      enum: ['invited', 'started', 'completed', 'graded'],
      default: 'invited'
    },
    testToken: {
      type: String,
      unique: true
    },
    proctorLogs: [proctorLogSchema],
    codeSubmissions: [submissionSchema],
    aiReport: {
      type: aiReportSchema,
      default: () => ({})
    }
  },
  {
    timestamps: true,
  }
);

candidateSchema.index({ email: 1, job: 1 }, { unique: true });

const MongooseCandidate = mongoose.model('Candidate', candidateSchema);

// Dynamically select DB Engine
const useLocalDb = 
  !process.env.MONGO_URI || 
  process.env.MONGO_URI.includes('cluster.mongodb.net') || 
  process.env.MONGO_URI === 'local';

const Candidate = useLocalDb ? LocalCandidate : MongooseCandidate;
export default Candidate;

import mongoose from 'mongoose';
import { LocalJob } from './LocalDB.js';

const testCaseSchema = new mongoose.Schema({
  input: { type: String, required: true },
  output: { type: String, required: true }
});

const questionSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  starterCode: { type: String, required: true },
  testCases: [testCaseSchema],
  language: { type: String, default: 'javascript' }
});

const jobSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    descriptionEmbedding: {
      type: [Number],
      default: []
    },
    recruiter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    questions: [questionSchema],
  },
  {
    timestamps: true,
  }
);

const MongooseJob = mongoose.model('Job', jobSchema);

// Dynamically select DB Engine
const useLocalDb = 
  !process.env.MONGO_URI || 
  process.env.MONGO_URI.includes('cluster.mongodb.net') || 
  process.env.MONGO_URI === 'local';

const Job = useLocalDb ? LocalJob : MongooseJob;
export default Job;

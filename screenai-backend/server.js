import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';

// Import Sockets & Routes
import { setupProctorSockets } from './sockets/proctorSocket.js';
import authRoutes from './routes/auth.js';
import jobRoutes from './routes/jobs.js';
import candidateRoutes from './routes/candidates.js';
import testRoutes from './routes/test.js';

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*', // Allow all origins for local/testing
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

// Middlewares
app.use(cors());
app.use(express.json());

// Routes mounting
app.use('/api/auth', authRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/candidates', candidateRoutes);
app.use('/api/test', testRoutes);

// Base route for connectivity verification
app.get('/', (req, res) => {
  res.json({ message: 'ScreenAI Backend running successfully!' });
});

// Configure Socket.io
setupProctorSockets(io);

// DB Connection
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error("CRITICAL: MONGO_URI is missing from environmental variables.");
  process.exit(1);
}

// Boot up server immediately so API is accessible
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("Connected to MongoDB database successfully.");
  })
  .catch((err) => {
    console.warn("WARNING: Database connection failed. Ensure MONGO_URI is correct in .env.");
    console.error("Connection Error details:", err.message);
  });

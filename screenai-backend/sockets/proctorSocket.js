import Candidate from '../models/Candidate.js';

export function setupProctorSockets(io) {
  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id}`);

    // Candidate joins the test room
    socket.on('join-test', async ({ candidateId }) => {
      socket.join(candidateId);
      socket.candidateId = candidateId;
      console.log(`Candidate ${candidateId} joined test socket.`);
    });

    // Recruiter joins to monitor a candidate or job live
    socket.on('join-recruiter', ({ jobId }) => {
      socket.join(`job-${jobId}`);
      console.log(`Recruiter joined monitor room for job-${jobId}.`);
    });

    // Handle proctor violation events sent from candidate client
    socket.on('proctor-event', async ({ candidateId, eventType, details }) => {
      try {
        console.log(`[Proctor Warning] Candidate ${candidateId}: ${eventType} - ${details}`);
        
        // Save the violation to the database
        const candidate = await Candidate.findById(candidateId);
        if (candidate) {
          candidate.proctorLogs.push({ eventType, details });
          await candidate.save();

          // Broadcast to recruiter in real-time
          io.to(`job-${candidate.job.toString()}`).emit('proctor-alert', {
            candidateId,
            candidateName: candidate.name,
            eventType,
            details,
            timestamp: new Date()
          });
        }
      } catch (err) {
        console.error("Error processing proctor socket event:", err);
      }
    });

    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.id}`);
    });
  });
}

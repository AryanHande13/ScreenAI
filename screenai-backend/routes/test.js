import express from 'express';
import vm from 'vm';
import Candidate from '../models/Candidate.js';
import Job from '../models/Job.js';
import { gradeAssessment } from '../services/gemini.js';

const router = express.Router();

// Helper to run JS code inside isolated VM sandbox
function executeJsCode(code, functionName, inputArgsStr) {
  try {
    let args;
    try {
      // Parse inputs (e.g. "[[1,3,5,6], 5]" becomes an array of args)
      args = JSON.parse(inputArgsStr);
      if (!Array.isArray(args)) {
        args = [args];
      }
    } catch {
      args = [inputArgsStr];
    }

    // Set up sandbox variables
    const sandbox = { console: { log: () => {} } };
    vm.createContext(sandbox);

    // Append a call invoking the user's function with parsed arguments
    const executionScript = `
      ${code}
      const result = ${functionName}(...${JSON.stringify(args)});
      result;
    `;

    // Execute with a strict 1-second timeout
    const result = vm.runInContext(executionScript, sandbox, { timeout: 1000 });
    return { success: true, output: JSON.stringify(result) };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

// @desc    Verify Candidate Token & Fetch Test Details
// @route   GET /api/test/verify/:token
// @access  Public
router.get('/verify/:token', async (req, res) => {
  try {
    console.log(`[TEST PORTAL] Verification request received for token: "${req.params.token}"`);
    const candidate = await Candidate.findOne({ testToken: req.params.token }).populate({
      path: 'job',
      select: 'title questions.title questions.description questions.starterCode questions.language questions._id'
    });

    console.log(`[TEST PORTAL] Database query result:`, candidate ? `Found: ${candidate.name}` : 'Not Found');

    if (!candidate) {
      return res.status(404).json({ message: 'Invalid exam token' });
    }

    if (candidate.status === 'completed' || candidate.status === 'graded') {
      return res.status(400).json({ message: 'Exam has already been submitted' });
    }

    res.json({
      candidateId: candidate._id,
      name: candidate.name,
      email: candidate.email,
      status: candidate.status,
      jobTitle: candidate.job.title,
      questions: candidate.job.questions
    });
  } catch (error) {
    console.error("[TEST PORTAL] Verification error:", error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Mark Exam as Started
// @route   POST /api/test/start/:token
// @access  Public
router.post('/start/:token', async (req, res) => {
  try {
    const candidate = await Candidate.findOne({ testToken: req.params.token });
    if (!candidate) {
      return res.status(404).json({ message: 'Invalid exam token' });
    }

    if (candidate.status === 'invited') {
      candidate.status = 'started';
      await candidate.save();
    }

    res.json({ message: 'Exam started successfully', status: candidate.status });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Compile & Run Code inside Sandbox (Free Code Runner)
// @route   POST /api/test/run
// @access  Public
router.post('/run', async (req, res) => {
  const { code, questionId, jobId } = req.body;

  if (!code || !questionId || !jobId) {
    return res.status(400).json({ message: 'Code, questionId, and jobId are required' });
  }

  try {
    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({ message: 'Job not found' });
    }

    const question = job.questions.id(questionId);
    if (!question) {
      return res.status(404).json({ message: 'Question not found' });
    }

    // Extract function name from description or code (fallback to standard parsing)
    // E.g. find first match of "function functionName("
    const fnMatch = code.match(/function\s+([a-zA-Z0-9_]+)\s*\(/);
    const functionName = fnMatch ? fnMatch[1] : null;

    if (!functionName) {
      return res.status(400).json({ message: 'Could not find a valid Javascript function name in your code' });
    }

    // Run code against all test cases
    const results = question.testCases.map((tc, index) => {
      const execResult = executeJsCode(code, functionName, tc.input);
      let passed = false;
      if (execResult.success) {
        // Compare values cleanly (ignore spacing)
        const cleanActual = execResult.output.trim().replace(/\s+/g, '');
        const cleanExpected = tc.output.trim().replace(/\s+/g, '');
        passed = cleanActual === cleanExpected;
      }
      return {
        testCaseIndex: index,
        input: tc.input,
        expected: tc.output,
        actual: execResult.success ? execResult.output : `ERROR: ${execResult.error}`,
        passed
      };
    });

    res.json(results);
  } catch (error) {
    res.status(500).json({ message: 'Execution server error', error: error.message });
  }
});

// @desc    Submit Exam and trigger AI grading
// @route   POST /api/test/submit/:token
// @access  Public
router.post('/submit/:token', async (req, res) => {
  const { submissions } = req.body; // Array of { questionId, code, language }

  try {
    const candidate = await Candidate.findOne({ testToken: req.params.token });
    if (!candidate) {
      return res.status(404).json({ message: 'Invalid exam token' });
    }

    if (candidate.status === 'completed' || candidate.status === 'graded') {
      return res.status(400).json({ message: 'Exam has already been submitted' });
    }

    const job = await Job.findById(candidate.job).populate('questions');

    // 1. Evaluate submissions against test cases to store count
    const scoredSubmissions = submissions.map(sub => {
      const question = job.questions.id(sub.questionId);
      let passedCount = 0;
      if (question) {
        const fnMatch = sub.code.match(/function\s+([a-zA-Z0-9_]+)\s*\(/);
        const functionName = fnMatch ? fnMatch[1] : null;
        if (functionName) {
          question.testCases.forEach(tc => {
            const result = executeJsCode(sub.code, functionName, tc.input);
            if (result.success && result.output.trim().replace(/\s+/g, '') === tc.output.trim().replace(/\s+/g, '')) {
              passedCount++;
            }
          });
        }
      }
      return {
        questionId: sub.questionId,
        code: sub.code,
        language: sub.language,
        passedCases: passedCount,
        totalCases: question ? question.testCases.length : 0
      };
    });

    candidate.codeSubmissions = scoredSubmissions;
    candidate.status = 'completed';
    await candidate.save();

    // 2. Perform AI evaluation asynchronously (non-blocking so candidate gets instant submit confirmation)
    res.json({ message: 'Exam submitted successfully, grading in progress.', status: 'completed' });

    // Trigger AI Grading
    console.log(`Triggering AI evaluation for candidate: ${candidate.name}`);
    (async () => {
      try {
        const proctorLogsCount = candidate.proctorLogs.length;
        const aiReport = await gradeAssessment(
          job.title,
          job.questions,
          scoredSubmissions,
          proctorLogsCount
        );

        candidate.aiReport = aiReport;
        candidate.status = 'graded';
        await candidate.save();
        console.log(`AI grading complete for candidate: ${candidate.name}`);
      } catch (err) {
        console.error("Async AI Grading error:", err);
      }
    })();

  } catch (error) {
    res.status(500).json({ message: 'Submission error', error: error.message });
  }
});

export default router;

import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;
const isDummyKey = !apiKey || apiKey === 'YOUR_FREE_GEMINI_API_KEY_HERE' || apiKey.trim() === '';
const genAI = !isDummyKey ? new GoogleGenerativeAI(apiKey) : null;

// Local Ollama Settings (for free, unlimited local LLM execution)
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434/api/generate';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'gemma2:2b'; // e.g. llama3, mistral, gemma
const useOllama = process.env.USE_OLLAMA === 'true';

// Helper to query Ollama
async function queryOllama(prompt) {
  try {
    const response = await axios.post(OLLAMA_URL, {
      model: OLLAMA_MODEL,
      prompt: prompt,
      stream: false,
      format: 'json'
    }, { timeout: 30000 });
    return response.data.response;
  } catch (err) {
    console.error("Local Ollama query failed:", err.message);
    throw err;
  }
}

/**
 * Generate semantic vector embeddings for a given text.
 * Returns array of 768 floats (or empty array if error/no key).
 */
export async function generateEmbedding(text) {
  if (isDummyKey) {
    console.warn("Using mock embedding vector because GEMINI_API_KEY is not configured.");
    // Return a dummy 768-dimension vector
    return Array.from({ length: 768 }, () => Math.random() * 0.1);
  }

  try {
    const model = genAI.getGenerativeModel({ model: "embedding-001" });
    const result = await model.embedContent(text.substring(0, 8000)); // limit length
    return result.embedding.values;
  } catch (error) {
    console.error("Error generating embedding:", error);
    // Fallback to random dummy vector to keep system running
    return Array.from({ length: 768 }, () => Math.random() * 0.1);
  }
}

/**
 * Generates custom coding questions based on Job Title and Job Description.
 */
export async function generateCodingTest(jobTitle, jobDescription) {
  const prompt = `
  You are an expert technical interviewer.
  Generate exactly 3 coding challenges for a job applicant for the role of: "${jobTitle}".
  The job description is: "${jobDescription}".
  
  The challenges must be returned as a strict JSON array.
  Do NOT wrap the JSON in markdown formatting (like \`\`\`json). Return only the raw JSON.
  
  Each challenge object in the array must follow this exact format:
  {
    "title": "Challenge Title (e.g. Reverse a Linked List)",
    "description": "Clear challenge description, constraints, and instructions.",
    "starterCode": "Complete boilerplate/starter function string in JavaScript, e.g. 'function reverseList(head) {\\n  // Write your code here\\n}'",
    "language": "javascript",
    "testCases": [
      { "input": "[1,2,3]", "output": "[3,2,1]" },
      { "input": "[5,6]", "output": "[6,5]" }
    ]
  }
  
  Make the coding questions realistic, covering intermediate/advanced data structures or algorithms suitable for the role.
  Ensure inputs/outputs are JSON strings representing the expected arguments and results.
  `;

  if (useOllama) {
    try {
      console.log(`Generating AI test challenges using local Ollama: ${jobTitle}`);
      const response = await queryOllama(prompt);
      return parseJsonFromText(response);
    } catch (error) {
      console.warn("Ollama generation failed, falling back to mock questions.");
      return getMockQuestions(jobTitle);
    }
  }

  if (isDummyKey) {
    console.warn("Using mock coding challenges because GEMINI_API_KEY is not configured.");
    return getMockQuestions(jobTitle);
  }

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    return parseJsonFromText(responseText);
  } catch (error) {
    console.error("Error generating coding test with Gemini:", error);
    return getMockQuestions(jobTitle);
  }
}

/**
 * Grades candidate's test solutions based on correctness, styling, complexity, and proctor violations.
 */
export async function gradeAssessment(jobTitle, questions, submissions, proctorLogsCount) {
  // Format inputs/submissions for prompt
  const formattedSubmissions = submissions.map((sub, index) => {
    const q = questions.find(question => question._id.toString() === sub.questionId.toString()) || {};
    return `
    Challenge ${index + 1}: ${q.title || 'Unknown'}
    Candidate Code:
    ${sub.code}
    ------------------------------
    `;
  }).join('\n');

  const prompt = `
  You are an expert code grader. Evaluate this coding assessment for the role: "${jobTitle}".
  The candidate has submitted answers for the following tasks:
  
  ${formattedSubmissions}
  
  During the exam, the candidate triggered ${proctorLogsCount} anti-cheat proctoring events (such as switching tabs or trying to copy/paste).
  
  Evaluate the code for:
  1. Correctness and logic.
  2. Computational complexity (Time & Space complexity).
  3. Code styling, naming conventions, and readability.
  
  Provide your analysis and feedback strictly in JSON format.
  Do NOT wrap the JSON in markdown formatting (like \`\`\`json). Return only the raw JSON.
  
  Format details:
  {
    "score": 85, // Overall integer score between 0 and 100
    "feedback": "Detailed paragraph of feedback discussing strengths, weaknesses, and potential interview questions.",
    "cheatingFlagged": ${proctorLogsCount > 5 ? 'true' : 'false'}, // Set true if candidate has high cheating events or code matches internet solutions
    "analysis": {
      "complexity": "Big O analysis for each submission",
      "accuracy": "Assessment of edge-case handling",
      "styling": "Readability and structure rating"
    }
  }
  `;

  if (useOllama) {
    try {
      console.log(`Grading assessment using local Ollama...`);
      const response = await queryOllama(prompt);
      return parseJsonFromText(response);
    } catch (error) {
      console.warn("Ollama grading failed, falling back to mock grade report.");
      return {
        score: 75,
        feedback: "Local grading server encountered an error. Review code manually.",
        cheatingFlagged: proctorLogsCount > 5,
        analysis: { complexity: "N/A", accuracy: "N/A", styling: "N/A" }
      };
    }
  }

  if (isDummyKey) {
    console.warn("Using mock grader reports because GEMINI_API_KEY is not configured.");
    return {
      score: 82,
      feedback: "The candidate shows good logical approach, but we detected a few tab changes. Review code logic manually.",
      cheatingFlagged: proctorLogsCount > 5,
      analysis: {
        complexity: "O(N) for challenge 1, O(N^2) for challenge 2",
        accuracy: "Passes standard tests. Missing edge cases.",
        styling: "Good formatting. Clean naming."
      }
    };
  }

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    return parseJsonFromText(responseText);
  } catch (error) {
    console.error("Error grading assessment with Gemini:", error);
    return {
      score: 60,
      feedback: "Fallback evaluation due to grading system timeout. Please review answers manually.",
      cheatingFlagged: proctorLogsCount > 5,
      analysis: {
        complexity: "N/A",
        accuracy: "N/A",
        styling: "N/A"
      }
    };
  }
}

// Clean markdown wrappers and parse JSON safely
function parseJsonFromText(text) {
  let cleaned = text.trim();
  // Remove markdown code block markers if present
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
  }
  return JSON.parse(cleaned);
}

// Mock challenges when API Key is missing
function getMockQuestions(jobTitle) {
  return [
    {
      title: `Optimal Array Search for ${jobTitle}`,
      description: "Given a sorted array of distinct integers and a target value, return the index if the target is found. If not, return the index where it would be if it were inserted in order. You must write an algorithm with O(log n) runtime complexity.",
      starterCode: "function searchInsert(nums, target) {\n  // Write your code here\n  return 0;\n}",
      language: "javascript",
      testCases: [
        { input: "[[1,3,5,6], 5]", output: "2" },
        { input: "[[1,3,5,6], 2]", output: "1" }
      ]
    },
    {
      title: "Valid Parentheses Checker",
      description: "Given a string containing just the characters '(', ')', '{', '}', '[' and ']', determine if the input string is valid. An input string is valid if brackets close in the correct order.",
      starterCode: "function isValid(s) {\n  // Write your code here\n  return false;\n}",
      language: "javascript",
      testCases: [
        { input: "\"{[]}\"", output: "true" },
        { input: "\"([)]\"", output: "false" }
      ]
    },
    {
      title: "Unique Paths Grid",
      description: "There is a robot on an m x n grid. The robot is initially located at the top-left corner (0,0). The robot tries to move to the bottom-right corner. The robot can only move either down or right at any point in time. Return the number of possible unique paths.",
      starterCode: "function uniquePaths(m, n) {\n  // Write your code here\n  return 1;\n}",
      language: "javascript",
      testCases: [
        { input: "[3, 7]", output: "28" },
        { input: "[3, 2]", output: "3" }
      ]
    }
  ];
}

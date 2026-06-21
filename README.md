# ScreenAI — AI-Proctored Candidate Assessment & Semantic Screening Platform

An enterprise-grade, modern **MERN (MongoDB, Express, React, Node.js)** full-stack application. It replaces standard resume keyword parsing and basic coding tests with an **AI-driven, semantic vector matchmaking and proctored assessment system**.

---

## 🌟 Key Technical Features

### 1. Semantic Resume Matcher (MongoDB Atlas Vector Search)
- **Problem with standard ATS:** Traditional systems fail when candidates write "Spring Framework" but the job specifies "Java Developer", even though they are highly related.
- **ScreenAI Solution:** Resume PDFs are parsed, converted into **768-dimension semantic vector embeddings** via the Google Gemini API, and evaluated using **Cosine Similarity** relative to the Job Description embedding. The recruiter dashboard displays candidates ranked by semantic relevancy.

### 2. Custom AI Exam Generation (Gemini API)
- Recruiters paste a raw Job Description.
- The backend prompts Gemini to parse requirements and programmatically generate exactly **3 relevant coding challenges** complete with descriptions, boilerplates, and test parameters.

### 3. Isolated JS Code Sandbox
- Inside the candidate portal, the code is tested against parameters in an isolated virtual execution environment using Node's native `vm` module.
- Includes execution timeout guards to prevent CPU resource abuse or infinite loop hangs.

### 4. Real-Time Socket Proctoring (WebSockets / Socket.io)
- While the candidate is answering, their browser logs anti-cheat events:
  - Tab-switching detection (`visibilitychange`).
  - Window focus loss (`blur`).
  - Clipboard bypass blocking (blocks copy-pasting code).
- Events are saved to the database and broadcasted in **real-time** directly to the recruiter's active monitor panel.

### 5. Monaco Code Editor
- Integrated VS Code core editor (`@monaco-editor/react`) featuring syntax highlighting and automatic layout adjustments.

---

## 🏗️ Folder Structure

```text
/screenai-backend       -> Node.js / Express Server & MongoDB Schema controllers
  /models               -> User.js, Job.js, Candidate.js schema models
  /middleware           -> JWT recruiter session auth
  /routes               -> REST controllers (auth, jobs, candidates, test execution)
  /services             -> Gemini API embedding & grading wrappers
  /sockets              -> Socket.io proctor log handlers
/screenai-frontend      -> React / Vite Dashboard & Client Workspace
  /src/components       -> Dashboard panels, Candidate portals, Auth components
  /src/services         -> Axios API mappings
  /src/index.css        -> Custom premium glassmorphic vanilla CSS styles
```

---

## 🚀 Setting Up the Project

### Prerequisite Checklist
1. **Node.js** (v16+ recommended).
2. **MongoDB Atlas Account** (Free M0 database cluster).
3. **Gemini API Key** (Free for developers, get one [here](https://aistudio.google.com/)).

### Step 1: Configure Backend
1. Open the backend folder:
   ```bash
   cd screenai-backend
   ```
2. Configure environmental variables in `.env`:
   - Open [screenai-backend/.env](file:///c:/Users/asus/Desktop/ATS/screenai-backend/.env)
   - Replace `MONGO_URI` with your connection string.
   - Replace `GEMINI_API_KEY` with your API key from Google AI Studio.
3. Start the Express server:
   ```bash
   npm run dev
   ```
   *The server runs on port `5000`.*

### Step 2: Configure Frontend
1. Open the frontend folder:
   ```bash
   cd ../screenai-frontend
   ```
2. Start the Vite React development server:
   ```bash
   npm run dev
   ```
   *The client runs on port `5173`.*

---

## 🧪 Testing the Complete Workflow

1. **Sign Up:** Access `http://localhost:5173` and create a Recruiter account.
2. **Create a Job:** Click "New Job", input a title (e.g. `React Specialist`) and a sample job description. Gemini will generate custom coding challenges in the background.
3. **Upload Candidates:** 
   - Enter a candidate name and email.
   - Upload any sample developer resume PDF (like the one in this workspace!).
   - ScreenAI parses the text, calculates semantic compatibility, and lists the applicant ranked by similarity score.
4. **Take the Assessment:**
   - Copy the unique invite link next to the candidate (e.g. `http://localhost:5173/#test/<token>`).
   - Paste it in a browser tab.
   - Read the rules and start the test.
   - Try **switching tabs** or **pasting text** inside the Monaco Editor. You will see a security warning flash on screen!
   - Write code for the challenges, press **"Run Tests"** to see console results, and then **"Submit Exam"**.
5. **Review Results:** Return to the recruiter dashboard. Click "View Report" to inspect the AI's grade analysis, Big-O metrics, and cheating log timestamps.

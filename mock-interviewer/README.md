# AI Mock Interviewer

A web application where you upload your CV, an AI interviewer asks questions based on that CV, evaluates each answer, and gives you a final score and feedback report.

**All free**: No AWS, no paid services. Runs locally with `npm run dev`.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Installation](#installation)
3. [Configuration](#configuration)
4. [Running the Application](#running-the-application)
5. [Free API Keys](#free-api-keys)
6. [Project Structure](#project-structure)
7. [How It Works](#how-it-works)
8. [Phase 2 (Future)](#phase-2-future)

---

## Prerequisites

- [Node.js](https://nodejs.org/) (v18 or v20 recommended)
- [npm](https://www.npmjs.com/) (comes with Node.js)
- A free AI API key from Google Gemini or Groq

## Installation

1. **Clone the repository** (or download the project files):

   ```bash
   git clone <repository-url>
   cd mock-interviewer
   ```

2. **Install dependencies** — both server and client:

   ```bash
   # Install server dependencies
   cd server
   npm install

   # Install client dependencies
   cd ../client
   npm install
   ```

3. **Install `better-sqlite3` native dependency** (Windows may need this):

   ```bash
   # In the server directory
   npm install better-sqlite3
   ```

   On Windows, if you encounter build errors with `better-sqlite3`, ensure you have:
   - Visual Studio Build Tools installed (or `npm install --global windows-build-tools`)
   - Python 3.x available in your PATH

## Configuration

1. **Create the `.env` file** in the `server/` directory:

   ```bash
   cd server
   copy .env.example .env
   ```

2. **Edit `.env`** and add your API key:

   ```
   LLM_PROVIDER=gemini
   GEMINI_API_KEY=your_actual_gemini_api_key_here
   # OR use groq:
   # LLM_PROVIDER=groq
   # GROQ_API_KEY=your_actual_groq_api_key_here
   # OLLAMA_ENDPOINT=http://localhost:11434
   PORT=5000
   FRONTEND_ORIGIN=http://localhost:5174
   ```

   - `LLM_PROVIDER`: Choose `gemini` (default), `groq`, or `ollama`
   - `GEMINI_API_KEY`: Get from [Google AI Studio](https://ai.google.dev/)
   - `GROQ_API_KEY`: Get from [Groq Cloud](https://console.groq.com/)
   - `OLLAMA_ENDPOINT`: If using local Ollama, default is `http://localhost:11434`
   - `PORT`: Server port (default 5000)
   - `FRONTEND_ORIGIN`: Vite dev server origin (default 5174)

3. **Create `.env.example`** (already included in the repo):

   ```
   LLM_PROVIDER=gemini
   GEMINI_API_KEY=your_gemini_api_key_here
   GROQ_API_KEY=your_groq_api_key_here
   OLLAMA_ENDPOINT=http://localhost:11434
   PORT=5000
   FRONTEND_ORIGIN=http://localhost:5174
   ```

   Never commit `.env` — it's in `.gitignore`.

## Running the Application

1. **Start the backend server**:

   ```bash
   # From the project root
   cd server
   npm run dev
   ```

   The server will start on `http://localhost:5000`.

2. **Start the frontend development server** (in a new terminal):

   ```bash
   # From the project root
   cd client
   npm run dev
   ```

   The frontend will start on `http://localhost:5174`.

3. **Open your browser** and navigate to `http://localhost:5174`.

4. **Use the application**:
   - Upload a CV (PDF or DOCX, max 5 MB)
   - Select a target role and level
   - Review the parsed CV data
   - Start the interview — 6 questions will be asked
   - Answer each question (type your response)
   - View the final report with scores and feedback

## Free API Keys

### Google Gemini

1. Go to [Google AI Studio](https://ai.google.dev/)
2. Click "Get API key"
3. Create a new key (no billing required for free tier)
4. Copy the key to your `.env` as `GEMINI_API_KEY`

### Groq

1. Go to [Groq Cloud](https://console.groq.com/)
2. Sign up for a free account
3. Create an API key
4. Copy the key to your `.env` as `GROQ_API_KEY`

### Ollama (Local)

1. Install [Ollama](https://ollama.com/) on your machine
2. Pull a model: `ollama pull llama2` or `ollama pull mixtral`
3. Set `LLM_PROVIDER=ollama` and `OLLAMA_ENDPOINT=http://localhost:11434`

## Project Structure

```
mock-interviewer/
├── server/
│   ├── index.js          # Express app, CORS, route mounting
│   ├── db.js             # SQLite initialization with better-sqlite3
│   ├── routes/cv.js      # CV upload and parsing endpoint
│   ├── routes/interview.js # Interview flow endpoints
│   ├── services/ai.js    # Provider-agnostic AI wrapper
│   ├── services/cv.js    # CV parsing (pdf-parse, mammoth)
│   └── prompts.js        # LLM prompts (CV extractor, interviewer, evaluator)
├── client/
│   ├── src/
│   │   ├── App.jsx       # Main app component
│   │   ├── components/
│   │   │   ├── UploadCV.jsx   # CV upload component
│   │   │   ├── Interview.jsx  # Interview flow component
│   │   │   ├── Report.jsx     # Final report component
│   │   │   ├── History.jsx    # History page component
│   │   │   └── Avatar.jsx     # Interviewer avatar component
│   │   ├── main.jsx       # Entry point
│   │   └── index.css      # Global styles (Tailwind @import)
│   ├── postcss.config.cjs # PostCSS config (CommonJS for module compatibility)
│   ├── tailwind.config.js # Tailwind CSS config
│   └── vite.config.js    # Vite dev server config
├── .env.example          # Environment variables template (never commit .env)
├── .gitignore            # Excludes .env and node_modules
├── package.json          # Root package.json with scripts
├── client/package.json   # Client dependencies
└── server/package.json   # Server dependencies
```

## How It Works

### 1. Upload CV

- User selects a PDF or DOCX file (max 5 MB)
- Server validates file type and size
- Text is extracted using `pdf-parse` (PDF) or `mammoth` (DOCX)
- The raw CV text is sent to the LLM with a structured prompt to extract: `{ name, skills, projects, experience, education }`
- The extracted JSON is returned to the user for confirmation
- The uploaded file is deleted immediately after parsing

### 2. Interview

- User selects a target role (e.g., "Backend Engineer") and level (e.g., "Junior")
- Server creates a session and generates the first question via the LLM
- Questions are spoken with the female `en-US-AriaNeural` Edge TTS voice. Only question text is sent to Microsoft Edge's online speech service; generated audio is not saved.
- The interviewer speaks each question automatically, then starts voice-answer recognition. The candidate selects **Finish answer** before **Next** appears. The camera preview stays local to the browser and camera tracks stop when leaving the interview.
- The interview layout fits the viewport without page scrolling, and **Finish interview** becomes available after two answered questions.
- For each of 6 turns:
  - User types an answer
  - Server evaluates the answer using the LLM evaluator, returning `{ technical_depth, clarity, relevance, feedback }` (1-5 scale)
  - Server stores the turn history
  - Server generates the next question, avoiding repeats and mixing CV-based + technical questions
  - If an answer was vague, a follow-up may be asked

### 3. Evaluation

- Each answer is scored on: `technical_depth`, `clarity`, `relevance` (1-5)
- Feedback is a short text comment
- A fixed rubric in the prompt ensures consistent scoring
- The evaluator ignores candidate demographics (name, gender, college, etc.)

### 4. Final Report

- Averages of all scores are computed in code (not by the LLM)
- The LLM writes the overall score out of 10, strengths, weaknesses, and 3 concrete improvements
- Report is saved to SQLite and displayed with a Recharts BarChart
- Includes: overall score, individual evaluations, strengths, weaknesses, improvements

### 5. History

- Past interviews are listed with date, role, and score
- (Phase 2: Full persistence across restarts)

## Scripts

### Root `package.json`

```json
{
  "scripts": {
    "dev": "concurrently \"cd server && npm run dev\" \"cd client && npm run dev\"",
    "install-all": "cd server && npm install && cd client && npm install"
  }
}
```

### Server `package.json`

```json
{
  "scripts": {
    "dev": "node --watch index.js",
    "start": "node index.js"
  }
}
```

### Client `package.json`

```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  }
}
```

## Phase 2 (Future - Not Built Yet)

These features are noted for future development but are **not** implemented:

- Voice interview: Browser Web Speech API for speech-to-text and text-to-speech
- User login: Authentication and user accounts
- Rate limiting: API request throttling
- Free deployment: Vercel for frontend, Render for backend

## Learn More

- [Vite](https://vitejs.dev/) - Frontend build tool
- [Tailwind CSS](https://tailwindcss.com/) - Styling framework
- [Express.js](https://expressjs.com/) - Node.js web framework
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) - SQLite wrapper
- [Google AI Studio](https://ai.google.dev/) - Free Gemini API
- [Groq Cloud](https://console.groq.com/) - Free Groq API
- [Ollama](https://ollama.com/) - Local LLMs
- [pdf-parse](https://www.npmjs.com/package/pdf-parse) - PDF text extraction
- [mammoth](https://www.npmjs.com/package/mammoth) - DOCX text extraction
- [Recharts](https://recharts.org/) - React charting library
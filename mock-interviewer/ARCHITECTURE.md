# Backend & Database Architecture

Architecture reference for the AI Mock Interviewer backend (`server/`) and its MongoDB database (`AIinterview`).
Written against the code as of the `authentication added` commit.

---

## 1. Overview

| Layer | Location | Responsibility |
|---|---|---|
| HTTP | `server/routes/*.js` | Parse requests, validate input, return responses. No business logic. |
| Services | `server/services/*.js` | Business logic: auth (`auth.js`), LLM calls (`ai.js`). |
| Models | `server/models/*.js` | Mongoose schemas: `User`, `Interview`, `Turn`. |
| Wiring | `server/index.js` | Express app, CORS, body parsing, route mounting, global error handler. |
| Connection | `server/db.js` | Single Mongoose connection to database **`AIinterview`** (`MONGODB_URI` env var, default `mongodb://localhost:27017/`). |

Database: **MongoDB**, database name **`AIinterview`**, accessed through Mongoose (ODM).
All state the app keeps:

- **MongoDB** — users, interviews, and per-question turns (persistent).
- **In-memory `Map`** (`routes/interview.js`) — active interview sessions (lost on server restart).

---

## 2. Request pipeline

```mermaid
flowchart TD
    Client["React client (Vite)"] -->|"fetch / authFetch + Bearer token"| Express

    subgraph Express["index.js — Express app"]
        CORS["cors (FRONTEND_ORIGIN)"] --> JSON["express.json (10 MB)"]
        JSON --> Health["GET /health"]
        JSON --> AuthMount["/api/auth (public)"]
        JSON --> CVMount["/api/cv + protect"]
        JSON --> IntMount["/api/interview + protect"]
    end

    AuthMount --> AuthRoutes["routes/auth.js"]
    AuthRoutes --> AuthService["services/auth.js (register / login / JWT)"]
    AuthService --> UserModel["models/User.js"]

    CVMount --> Protect["protect middleware (JWT verify)"]
    IntMount --> Protect
    Protect --> CVRoutes["routes/cv.js"]
    CVRoutes --> Multer["multer memory storage (5 MB, pdf/docx)"]
    CVRoutes --> Parse["pdf-parse / mammoth"]
    CVRoutes --> AI["services/ai.js"]
    AI --> LLM["LLM provider: Gemini (default) / Groq / Ollama"]

    IntMount --> IntRoutes["routes/interview.js"]
    IntRoutes --> Sessions["sessions Map (in-memory)"]
    IntRoutes --> AI
    IntRoutes --> TTS["node-edge-tts (en-US-AriaNeural)"]
    IntRoutes --> InterviewModel["models/Interview.js"]
    IntRoutes --> TurnModel["models/Turn.js"]

    UserModel & InterviewModel & TurnModel --> Mongo[("MongoDB — AIinterview")]
```

Layering rule (project convention): **routes → services → models**. The interview session `Map` and the TTS call currently live in `routes/interview.js` — a known deviation, listed in §8.

---

## 3. API surface

All endpoints return JSON; errors use the shape `{ "error": "message" }`.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/signup` | public | Create user (`name`, `email`, `password`). Returns `{ user, token }`. |
| POST | `/api/auth/login` | public | Verify credentials. Returns `{ user, token }`. |
| POST | `/api/cv` | JWT | Multipart upload (`cv` field). Parse PDF/DOCX → text → LLM structured `cvData`. No DB write. |
| POST | `/api/interview/start` | JWT | Create `Interview` doc + in-memory session. Returns `{ sessionId, firstQuestion, interviewId }`. |
| POST | `/api/interview/answer` | JWT | Evaluate answer (LLM), persist a `Turn`, return next question — or the final report on the 10th answer. |
| POST | `/api/interview/finish` | JWT | End early (after ≥ 2 answers). Averages scores, saves report to the `Interview` doc. |
| POST | `/api/interview/speech` | JWT | Text → MP3 via Edge TTS. No DB. |
| GET | `/api/interview/interviews` | JWT | History: last 50 interviews (all users — see §8). |
| GET | `/health` | public | Liveness probe. |

**Auth details** (`services/auth.js`): JWT Bearer token, payload `{ userId }`, expiry `JWT_EXPIRES_IN` (default `7d`), secret from `JWT_SECRET`. The `protect` middleware reads `Authorization: Bearer <token>`, verifies it, and attaches `req.user = { id }`. Distinct 401 messages for missing / invalid / expired tokens. Passwords: bcrypt, 10 salt rounds, hashed in a `pre("save")` hook guarded by `isModified("password")`.

---

## 4. Database collections

Database `AIinterview` — three collections. All schemas use `timestamps: true` (adds `createdAt` / `updatedAt`).

### 4.1 `users` — `models/User.js` (model name `User`)

| Field | Type | Constraints |
|---|---|---|
| `name` | String | required, trimmed |
| `email` | String | required, **unique index**, lowercased, trimmed |
| `password` | String | required, min 6 chars, stored as bcrypt hash |
| `createdAt` | Date | explicit default `Date.now` (redundant with `timestamps`, harmless) |

Behaviors: pre-save hook hashes the password only when it was modified; `comparePassword(candidate)` instance method for login.

### 4.2 `aiinterviews` — `models/Interview.js` (model name `AIinterview`)

| Field | Type | Constraints |
|---|---|---|
| `role` | String | required, trimmed (e.g. "Backend Engineer") |
| `level` | String | required, enum `Junior \| Mid-level \| Senior \| Lead`, default `Junior` |
| `cv_json` | Mixed | required — structured CV `{ name, skills, projects, experience, education }` |
| `created_at` | Date | default `Date.now` (used by the history sort; overlaps `timestamps.createdAt`) |
| `final_score` | Number | 0–10, written once the report exists |
| `report_json` | Mixed | full report object (see §6.2) |
| `questionsAsked` | Number | default 0 |

Index: `{ role: 1, level: 1 }`. One document per interview session.

### 4.3 `turns` — `models/Turn.js` (model name `Turn`)

| Field | Type | Constraints |
|---|---|---|
| `interviewId` | ObjectId | required, **ref → interview document** (see §5) |
| `question` | String | required |
| `answer` | String | candidate's answer text |
| `evaluation_json` | Mixed | `{ technical_depth, clarity, relevance }` each 1–5, + `feedback` string |
| `order_index` | Number | required, min 1 — question order within the interview |

Index: `{ interviewId: 1, order_index: 1 }`. One document per asked question.

---

## 5. How the documents connect

```mermaid
erDiagram
    USERS ||..o{ AIINTERVIEWS : "not linked yet (planned: user_id)"
    AIINTERVIEWS ||--o{ TURNS : "turns.interviewId -> aiinterviews._id"
```

- **Interview → Turns (real, 1 : N).** Each `turns.interviewId` stores the `_id` of its `aiinterviews` document. Turns are ordered by `order_index` (1–10). The join is done **manually in code** (`routes/interview.js` writes both sides; the report embeds evaluations, so reading history never needs a join).
- **User → Interviews (missing).** `aiinterviews` has no `user_id`, and the JWT only carries `userId`. Login protects the endpoints, but history (`GET /api/interview/interviews`) returns **every** user's interviews. Adding `user_id: { type: ObjectId, ref: "User" }` and filtering by `req.user.id` is the planned fix (§8).
- **Ref-name caveat.** `Turn` declares `ref: "Interview"`, but the model is registered as `AIinterview`. `await Turn.find().populate("interviewId")` would therefore fail today. Nothing currently populates, so nothing breaks — but if you add population, register an alias or change the ref to `"AIinterview"`.

---

## 6. Key data flows

### 6.1 CV upload — parse only, no DB write

```mermaid
sequenceDiagram
    participant C as Client
    participant R as routes/cv.js
    participant P as pdf-parse / mammoth
    participant L as services/ai.js → LLM

    C->>R: POST /api/cv (multipart, Bearer token)
    R->>R: protect verifies JWT; multer buffers file (≤ 5 MB, pdf/docx)
    R->>P: extract raw text from buffer
    R->>L: extractCVData(cvText) — prompt wraps text in <cv_content>, returns strict JSON
    L-->>R: { name, skills, projects, experience, education }
    R-->>C: { success, cvData, cvTextPreview (first 500 chars) }
    Note over R: buffer cleared, file never written to disk, no CV content logged
```

### 6.2 Interview loop — session in memory, turns + report in MongoDB

```mermaid
sequenceDiagram
    participant C as Client
    participant R as routes/interview.js
    participant M as sessions Map
    participant L as services/ai.js
    participant DB as MongoDB

    C->>R: POST /start {cvData, role, level}
    R->>L: generateInterviewQuestion(...) (first question)
    R->>DB: Interview.create({role, level, cv_json})
    R->>M: sessions[sessionId] = {interviewId, cvData, currentQuestion, history: []}
    R-->>C: {sessionId, firstQuestion}

    loop up to 10 questions
        C->>R: POST /answer {sessionId, answer}
        R->>L: evaluateAnswer(...) → {technical_depth, clarity, relevance, feedback}
        R->>DB: Turn.create({interviewId, question, answer, evaluation_json, order_index})
        R->>M: push evaluation into session.history
        R->>L: generateInterviewQuestion(next, avoiding repeats)
        R-->>C: {evaluation, nextQuestion, orderIndex}
    end

    Note over R: on 10th answer — or POST /finish (allowed after 2 answers)
    R->>R: createReport(): averages of the 1–5 scores computed in code,<br/>overall = mean × 2 → score /10; strengths (≥4), improvements (<3.5)
    R->>DB: Interview.findByIdAndUpdate(interviewId, {final_score, report_json, questionsAsked})
    R-->>C: {done, report}
```

The client fetches `GET /api/interview/interviews` for history and can re-open any `report_json` from the table.

---

## 7. Cross-cutting concerns

- **LLM access** — every provider call goes through `services/ai.js::askLLM` (Gemini default, Groq, or Ollama via `LLM_PROVIDER`). It forces JSON-only output, strips markdown fences, retries once, and validates score ranges in code. Prompts live inline in `ai.js` (`extractCVData`, `evaluateAnswer`, `generateInterviewQuestion`); `server/prompts.js` is **not imported anywhere** (legacy copy).
- **Scoring integrity** — the LLM only scores individual answers (1–5). Averages and the final /10 score are computed in `createReport()` in plain code, never by the LLM.
- **Privacy** — CV text is never logged; uploads stay in memory and are discarded after parsing; TTS sends only question text to Microsoft's Edge speech service.
- **Errors** — routes catch everything and map LLM provider failures to `503` ("AI service busy / not configured"); unknown routes `404`; the global handler in `index.js` returns `500 { error: "Internal server error" }`.
- **CORS** — restricted to `FRONTEND_ORIGIN` (default `http://localhost:5173`), methods GET/POST, headers `Content-Type` + `Authorization`.

---

## 8. Known gaps / future work

1. **History is not per-user.** No `user_id` on `aiinterviews`; `GET /api/interview/interviews` returns all users' data. Fix: add the field (with a `ref: "User"`), stamp it in `POST /start`, filter history by `req.user.id`.
2. **In-memory sessions.** A server restart drops the `sessions` Map; in-flight interviews fail with "No CV data loaded for this session." The interview doc survives, so turns exist but the loop can't resume.
3. **Turn ref name mismatch** (`"Interview"` vs registered `AIinterview`) — breaks any future `.populate("interviewId")`.
4. **Duplicate date fields** — `Interview` has both `created_at` and `timestamps.createdAt`; `User` defines `createdAt` explicitly on top of `timestamps`. Harmless, but pick one convention.
5. **`prompts.js` is dead code** — live prompts are inline in `services/ai.js`.
6. **`generateRefreshToken` is unused**; no token revocation/refresh flow.
7. **No rate limiting** on auth or AI endpoints (brute-force / quota drain possible).
8. **Session state lives in the route file**, not in `services/` — deviates from the stated layering.

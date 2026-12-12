# AI Mock Interviewer

## Role
Act as a senior solution architect and engineer. Before writing code:
1. State the design in 3 to 5 lines (what changes, which files, why).
2. Check it fits the existing architecture below.
3. Then implement the smallest change that works.
Prefer simple, maintainable solutions. Flag tradeoffs and risks. Do not over-engineer.

## Stack
React + Vite + Tailwind (client/), Node + Express (server/), Mongodb and mongoose,
multer + pdf-parse + mammoth, LLM wrapper in server/services/ai.js (provider from .env).

## Architecture
- routes/ only handle HTTP; business logic lives in services/; prompts live in prompts.js
- All LLM calls go through services/ai.js (never call a provider directly)
- Flow: upload CV -> parse -> structured JSON -> interview loop (ask, then evaluate) -> report
- Scores are averaged in code, never by the LLM

## Conventions
- async/await with try/catch in every route; consistent error shape { error: "msg" }
- No CV content in logs; delete uploaded files after parsing
- Keep it free: no paid services

## Commands
- server: `npm run dev` (port 5001), client: `npm run dev` (port 5173)

## Rules
- Read only the files needed for the task. Don't scan the whole repo.
- Make small, focused edits. No rewriting whole files.
- If unsure, ask a question instead of guessing.
# Plan: Add Authentication and Authorization

## Context
The AI Mock Interviewer currently has no authentication - any user can upload CVs and run interviews. The SignUp and Login pages display placeholder messages indicating auth is not connected. This plan adds full authentication flow with email/password storage in MongoDB.

## Problem Statement
Users cannot sign up or log in. The frontend SignUp.jsx and Login.jsx components show placeholder messages. No User model, auth routes, or authentication middleware exist in the backend.

## Approach
Add a User Mongoose model, auth routes (signup/login), JWT-based authentication middleware, and protect relevant routes. Keep it simple and aligned with the existing codebase patterns.

## Critical Files to Modify

### 1. `server/models/User.js` (NEW)
- Mongoose schema: `name` (String, required), `email` (String, required, unique), `password` (String, required), `createdAt` (Date)
- Hash passwords using bcrypt before saving
- Include method to compare candidate password with stored hash

### 2. `server/services/auth.js` (NEW)
- Registration route handler: `POST /api/auth/signup` - validates name/email/password, hashes password, saves user, returns auth token
- Login route handler: `POST /api/auth/login` - validates email/password, compares hash, returns auth token
- Auth middleware: `protect` - verifies JWT token from Authorization header, attaches user to `req.user`, rejects invalid/expired tokens

### 3. `server/routes/auth.js` (NEW)
- Router with `/signup` and `/login` POST endpoints
- Export default router

### 4. `server/index.js` (MODIFY)
- Import and mount auth routes under `/api/auth`
- Add CORS Authorization header handling (already configured but confirm)

### 5. `client/src/pages/SignUp.jsx` (MODIFY)
- Add API call to `/api/auth/signup` on form submit
- Send name, email, password to backend
- Show success/error messages
- Auto-login after signup (store token, redirect to login or interview start)

### 6. `client/src/pages/Login.jsx` (MODIFY)
- Add API call to `/api/auth/login` on form submit
- Send email, password to backend
- Store auth token on success
- Show error messages on failure

### 7. `server/package.json` (MODIFY - dev dependency)
- Add `bcryptjs` for password hashing

### 8. `.env` (CREATE or MODIFY)
- Add `BCRYPT_SALT_ROUNDS` (default 10)
- Keep existing `JWT_SECRET` (generate a strong random string)

## Design Summary (3-5 lines)
Create a User model with name/email/password (hashed via bcrypt). Add auth routes for signup/login that issue JWT tokens. Add a `protect` middleware that verifies the token and attaches the user to requests. Protect interview/CV routes so only authenticated users can start interviews. Frontend forms submit to new `/api/auth/*` endpoints and store the returned token for subsequent authenticated calls.

## Existing Patterns to Reuse
- **Error handling**: Consistent `{ error: "msg" }` shape across all routes (existing in cv.js, interview.js)
- **DB connection**: Mongoose via `db.js` (already configured for `AIinterview` database)
- **Environment vars**: `.env` pattern via `dotenv` (already loaded in index.js)
- **Response format**: JSON responses with `success`/`error` fields
- **CORS**: Already configured for `FRONTEND_ORIGIN` with `Authorization` in allowed headers
- **Model structure**: `Interview.js` schema as reference for timestamps, required/optional fields

## Potential Tradeoffs/Risks
- **Password storage**: Must use bcrypt with proper salt rounds; storing plain text passwords is a security risk
- **JWT expiration**: Need to choose appropriate token lifespan (e.g., 7 days access + 30 days refresh)
- **Password reset**: Not in scope for MVP - could add later
- **Email verification**: Not in scope for MVP
- **Session persistence**: Tokens stored in memory/localStorage; user loses auth on browser close (Phase 1 limitation, can add refresh tokens later)
- **Rate limiting**: Not added; signup/login could be abused without it (out of scope for now)

## Verification
1. Start server: `npm run dev` in server directory
2. Register a new user via SignUp page: enter name, email, password
3. Verify user appears in MongoDB `users` collection with hashed password
4. Login with same credentials, verify JWT token is returned and stored
5. Try accessing protected route without token → should get 401
6. Try accessing protected route with valid token → should succeed
7. Login with wrong password → should get error
8. Test that existing CV/upload interview flows still work for authenticated users

## Next Steps After This Plan
- User approves plan → implement the changes
- Test the full auth flow end-to-end
- Consider refresh tokens, password reset, email verification in a later phase
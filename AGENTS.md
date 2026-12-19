# WayMark: Agent Rules

## What this project is
WayMark is an AI travel planner. Frontend: React + Vite + Tailwind (`front/`).
Backend: Express + Mongoose (`back/`). AI: Groq primary, Gemini backup & vision.
Deployed on Vercel (`front/`) and Render (`back/`).

## How to work
1. Read the files you will touch before editing them.
2. Make small, reviewable changes; never break existing working behavior.
3. Write failing tests first for security/P0/P1 changes, then fix and verify all tests pass.
4. Do not touch the UI unless the task says so.
5. Never commit `.env` files, API keys, or secrets.

## Commands
- Backend install: `cd back && npm install`
- Backend dev: `cd back && npm run dev`
- Backend test: `cd back && npm test`
- Seed admin: `cd back && npm run seed:admin -- --email ... --password ...`
- Frontend build: `cd front && npm run build`

## Security rules (never break these)
- Every query on user data filters by the logged-in user (`{ _id, user: req.user._id }`).
- Trip, expense, checklist, group, journal, and memory routes call `assertTripAccess(tripId, userId)` from `utils/access.js` (returns `404`, not `403`, to outsiders).
- Never accept `role`, `user`, `owner`, `paidBy` spoofing from `req.body`; never spread `req.body` into a Mongoose model.
- Registration (`registerSchema` / `registerUser`) always forces `USER_ROLES.USER`. Admins are created only via `src/scripts/seedAdmin.js`.
- Password reset and email verification tokens use `crypto.randomBytes(32)` stored as SHA-256 hashes with expiry.
- Money math uses integer minor units (`amountMinor`) with currency conversion before updating trip totals.
- User strings in `RegExp` always pass through `escapeRegex` (`utils/regexHelper.js`).
- User input in AI prompts goes through `JSON.stringify` with length caps; AI JSON outputs are validated with Joi before saving.
- Never use `execSync` with external/temp files; use async `execFile` with argument arrays and timeouts.
- Keep `app.set('trust proxy', 1)`, Helmet CSP, `authLimiter`, and `aiLimiter`.
- Uploads allow JPEG, PNG, WebP only up to 5 MB.
- Missing required env keys fail fast at startup (`config/envCheck.js`).

## Testing rules
- Use Jest, Supertest, and `mongodb-memory-server` (`tests/setup.js`). Never connect tests to a real database or real AI/Cloudinary APIs.
- Tests live in `back/tests/` mirroring `src/routes/`.

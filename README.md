# WayMark

AI-powered MERN travel planner with day-by-day itineraries, group trip collaboration, multi-currency expense splitting, packing checklists, travel journals, memories, Travel DNA, and an integrated Admin Console.

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS (deployed on Vercel)
- **Backend:** Node.js, Express, Mongoose / MongoDB (deployed on Render)
- **AI & Services:** Groq (`openai/gpt-oss-20b` primary), Gemini (`gemini-flash-lite-latest` backup & vision), Cloudinary, Open-Meteo, OSRM

## Project Structure

- `front/` — React + Vite client (`src/pages/`, `src/components/`, `src/context/`, `src/utils/`)
- `back/` — Express + Mongoose MVC API (`src/routes/`, `src/controllers/`, `src/services/`, `src/models/`, `src/utils/`, `tests/`)

## Local Setup

### 1. Environment Variables

Copy the example environment files and fill in your values:

```bash
cp back/.env.example back/.env
cp front/.env.example front/.env
```

See [back/.env.example](back/.env.example) and [front/.env.example](front/.env.example) for every variable read by the application. Missing required backend variables fail fast at startup (`src/config/envCheck.js`).

### 2. Install & Run Backend

```bash
cd back
npm install
npm run dev
```

### 3. Install & Run Frontend

```bash
cd front
npm install
npm run dev
```

### 4. Seed Admin Account (Optional)

Public registration always creates `USER` accounts. To seed or promote an `ADMIN` account:

```bash
cd back
node src/scripts/seedAdmin.js --email "admin@example.com" --password "StrongPassword" --name "WayMark Admin"
```

## Testing & Linting

Backend tests use Jest, Supertest, and `mongodb-memory-server` (isolated in-memory DB, never touches live Atlas data):

```bash
cd back
npm test
npm run lint
```

## Security Controls & Hardening Summary

- **Auth & RBAC:** Registration strips/ignores `role` and always forces `USER`. `verifyJWT` and `authorizeRoles("ADMIN")` protect `/api/v1/admin/*`; suspended accounts (`isActive: false`) are blocked at login and refresh.
- **Password Reset & Email Verification:** Single-use `crypto.randomBytes(32)` tokens stored as SHA-256 hashes with expiry (`15m` reset, `24h` verify); password reset clears active refresh tokens and returns identical responses regardless of email existence.
- **Object-Level Access Control (`assertTripAccess`):** Shared access helper enforces ownership or `ACCEPTED` group membership on trip, expense, split, group, packing, journal, and memory routes (`404` returned to outsiders).
- **AI Cache & Prompt Hardening:** Only unedited AI trips (`isAiGenerated: true`, `cacheable: true`) with matching preferences/currency are cached; private `notes` and foreign `aiMeta` are never copied; prompts isolate user input via `JSON.stringify` and validate AI JSON outputs with Joi.
- **Abuse & Input Protection:** Express `trust proxy` enabled for Render, per-route auth/AI/weather/map/join rate limiters, Helmet CSP + Vercel security headers, `escapeRegex` against ReDoS, integer minor-unit (`amountMinor`) expense math, SSRF/HTTPS validation on links & banners, and JPEG/PNG/WebP (<= 5 MB) upload limits.
- **Dependency Audit Note:** Backend upgraded to `mongoose@9`, `nodemailer@10`, and `multer@2` with `npm audit fix` applied (`npm audit --omit=dev` reports **0** production vulnerabilities in `back/`); frontend dependencies patched via `npm audit fix`.

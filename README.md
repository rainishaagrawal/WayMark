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

See `back/.env.example` and `front/.env.example` for every variable read by the application.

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

Admin accounts cannot be created via public registration. Seed an admin account using:

```bash
cd back
node src/scripts/seedAdmin.js --email "admin@example.com" --password "StrongPassword" --name "WayMark Admin"
```

## Running Tests

Backend tests use Jest, Supertest, and `mongodb-memory-server` (never touches a live database):

```bash
cd back
npm test
```

## Hardening Roadmap

1. **Phase 0 (Safety Net):** Test runner, `.env.example`, `README.md`, and baseline auth tests.
2. **Phase 1 (P0 Security):** Lock down Google OAuth placeholder, IDOR ownership checks (`assertTripAccess`), hashed password-reset tokens, and AI trip cache isolation.
3. **Phase 2 (P1 Stability):** Proxy trust, route rate limits, escaped regex search, async sticker backgrounding, frontend token refresh, integer minor-unit expenses, expiring crypto group invites, account deletion checks, AI schema validation, and Helmet CSP.
4. **Phase 3 (Honest Features):** Remove silent mock fallbacks and add startup env checks.
5. **Phase 4 (Polish):** Naming consistency, pagination caps, cascade deletes, ESLint/Prettier, and dependency audit.

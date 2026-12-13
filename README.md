# Career Connect — Student Career Guidance, College & Scholarship Portal

A **zero-dependency, full-stack web application** built with **Node.js (ES Modules)** and **Modular Vanilla JavaScript** to help students across **Jammu & Kashmir, Bihar, and Jharkhand** discover colleges, take career aptitude assessments, explore structured career roadmaps, and find government scholarships & counselling portals.

---

## Why This Project Stands Out (Engineering Highlights)

- **Zero External Dependencies:** Built purely on Node.js core modules (`node:http`, `node:fs/promises`, `node:crypto`, `node:path`, `node:url`) and native browser ES6+ modules—no frameworks, no ORM, and zero `node_modules` bloat.
- **Custom Cryptographic Auth & Sessions:**
  - Password hashing using `scryptSync` with a random 16-byte salt and constant-time verification (`timingSafeEqual`).
  - Custom **HMAC-SHA256 (`HS256`)** signed session tokens with 7-day expiration, delivered via `HttpOnly` cookies.
- **Security-First Static & API Serving:**
  - Strict URL decoding and path-traversal protection (`resolveClientPath`) preventing `..` and null-byte escapes.
  - `X-Content-Type-Options: nosniff`, `Cache-Control` policies, and sanitized user payloads.
- **In-Memory Dataset Caching:** `mtimeMs`-aware dataset caching in `dataRoutes.js` to avoid redundant disk reads while staying automatically fresh on file updates.
- **Clean Modular Architecture:** Separation of concerns across backend (`routes/`, `utils/`) and frontend (`core/`, `services/`, `components/`, `pages/`).

---

## Key Features

- **287+ Verified Colleges Directory:** Filterable by state (`J&K`, `Bihar`, `Jharkhand`), region, city, academic stream, institution type, hostel availability, and keyword search.
- **36 Government Schemes & Scholarships:** Filterable by state scope, category, authority, and search query, with direct links to official portals.
- **Career Aptitude Assessment:** 10-question interactive test that computes stream scores, recommends career paths, matches relevant colleges, and persists results to the student's profile.
- **10 Career Roadmaps:** Step-by-step career pathways with persistent milestone progress tracking.
- **Student Dashboard:** Manage academic profile, bookmarked colleges, saved aptitude results, roadmap progress, and an admission document checklist.
- **Light & Dark Theme:** Persistent theme toggle respecting `prefers-color-scheme` and `localStorage`.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Runtime** | Node.js (`>= 18.0.0`, ES Modules) |
| **Backend** | Native `node:http` REST API, `node:crypto`, JSON file-backed store |
| **Frontend** | HTML5, CSS3 (Custom Properties / Design Tokens), Modular Vanilla JS |
| **Auth** | `scrypt` password hashing + HMAC-SHA256 `HttpOnly` cookie sessions |

---

## Project Structure

```text
career-connect/
├── package.json
├── client/
│   ├── index.html
│   ├── assets/images/        # Campus & regional imagery
│   ├── css/                  # Design tokens, base, components, per-page styles
│   ├── data/                 # JSON datasets (states, colleges, schemes, roadmaps, questions)
│   ├── js/
│   │   ├── core/             # API client, state store, theme manager, utilities
│   │   ├── services/         # Auth, college, roadmap, scheme, state, and test services
│   │   ├── components/       # Navbar, footer, modal, toast, college card
│   │   └── pages/            # Page controllers
│   └── pages/                # colleges, dashboard, roadmap, scholarships, test
└── server/
    ├── server.js             # HTTP server & secure static file handler
    ├── db/users.json         # User persistence store
    ├── routes/               # apiRouter, authRoutes, dataRoutes, userRoutes
    └── utils/                # crypto (scrypt/HMAC), fileStore, http helpers
```

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server health check |
| `GET` | `/api/states` | Supported states & official counselling portals |
| `GET` | `/api/colleges` | Query colleges (`search`, `state`, `region`, `city`, `stream`, `type`, `hostel`) |
| `GET` | `/api/schemes` | Query scholarships & schemes (`state`, `category`, `authority`, `search`) |
| `GET` | `/api/roadmaps` | Fetch career roadmaps |
| `GET` | `/api/questions` | Fetch career assessment questions |
| `POST` | `/api/auth/register` | Register a new student account |
| `POST` | `/api/auth/login` | Authenticate and set session cookie |
| `GET/POST/PUT` | `/api/user/profile` | Read or update authenticated student profile |
| `POST` | `/api/user/bookmarks` | Toggle or sync bookmarked colleges |
| `POST` | `/api/user/test-results` | Save aptitude test results |
| `POST` | `/api/user/roadmap-progress` | Update career roadmap progress |

---

## Getting Started

**Prerequisites:** Node.js `v18.0.0` or higher.

```bash
# 1. Clone the repository
git clone https://github.com/code-with-bishal/career-connect.git
cd career-connect

# 2. Start the server (no npm install required!)
npm start
```

Open **http://localhost:3000** in your browser.

> **Optional Environment Variables:**
> - `PORT` — Server port (defaults to `3000`)
> - `SESSION_SECRET` — Secret key for signing HMAC-SHA256 session tokens

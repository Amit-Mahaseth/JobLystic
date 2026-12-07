# JobLystic — Backend Microservices

An event-driven, AI-powered backend architecture powering **JobLystic** (JobAnalytics). The backend consists of three independent microservices communicating synchronously via RESTful APIs and asynchronously via RabbitMQ message queues.

---

## Architecture Overview

```
                      +-------------------+
                      |  React Frontend   |
                      |  (Port: 5173)     |
                      +---------+---------+
                                |
             +------------------+------------------+
             | (REST / Cookies)                    | (REST / Cookies)
             v                                     v
   +-------------------+                 +-------------------+
   |   Auth Service    |                 |    AI Service     |
   |   (Port: 3000)    |                 |   (Port: 3002)    |
   +---------+---------+                 +---------+---------+
             |                                     |
             | [RabbitMQ: Publish Events]          | [Google Gemini 2.5]
             |  - user_registered                  | [Puppeteer (PDF)]
             |  - user_logged_in                   | [Octokit & Firecrawl]
             v                                     v
   +-------------------+                 +-------------------+
   |   RabbitMQ Bus    |                 |     MongoDB       |
   +---------+---------+                 +-------------------+
             |
             | [Consume Events]
             v
   +-------------------+
   |   Notification    |
   |   (Port: 3001)    |
   |   [Nodemailer]    |
   +-------------------+
```

---

## Microservices Breakdown

| Service | Port | Description | Primary Dependencies |
| :--- | :--- | :--- | :--- |
| **Auth Service** | `3000` | User authentication, session cookies, Google OAuth 2.0, OTP password resets | Express 5, Mongoose, Passport, bcrypt, JWT, amqplib, Jest |
| **AI Service** | `3002` | Resume PDF parsing, Gemini-powered interview reports, ATS resume compilation, project audits | Express 5, Mongoose, `@google/genai`, `pdf-parse`, `puppeteer`, `@octokit/rest`, `firecrawl`, Zod |
| **Notification Service** | `3001` | Asynchronous worker consuming RabbitMQ events to dispatch transactional HTML emails | Express 5, Mongoose, `amqplib`, `nodemailer` |

---

## Directory Structure

```
Backend/
├── Ai/                           # AI Evaluation & Report Generation Service
│   ├── src/
│   │   ├── config/               # Environment variable loader
│   │   ├── controllers/          # Report, GenerateAiResume & AnalyzeProject controllers
│   │   ├── db/                   # MongoDB connection logic
│   │   ├── middlewares/          # JWT auth & Multer file upload
│   │   ├── models/               # Separate report, project analysis & generated resume schemas
│   │   ├── routes/               # Report, GenerateAiResume & AnalyzeProject routes
│   │   ├── services/
│   │   │   ├── AiResume/         # Resume generation service & Zod schema
│   │   │   ├── CompanyResearch/  # Company research service & Zod schema
│   │   │   ├── ProjectAnalyze/   # Project audit service & Zod schema
│   │   │   └── Report/           # Interview report service & Zod schema
│   │   └── app.js
│   ├── server.js                 # Entry point (Port 3002)
│   └── package.json
│
├── Auth/                         # Authentication & User Management Service
│   ├── src/
│   │   ├── brokers/              # RabbitMQ publisher & subscriber
│   │   ├── config/               # Auth configuration
│   │   ├── controllers/          # auth.controller.js
│   │   ├── db/                   # MongoDB connection logic
│   │   ├── middlewares/          # JWT verification & express-validator rules
│   │   ├── models/               # auth.models.js (User Schema)
│   │   ├── routes/               # auth.routes.js
│   │   ├── utils/                # Email utilities
│   │   └── app.js
│   ├── tests/                    # Jest automated test suites
│   ├── server.js                 # Entry point (Port 3000)
│   └── package.json
│
└── Notification/                 # Asynchronous Email Worker Service
    ├── src/
    │   ├── brokers/              # RabbitMQ connection & event listener
    │   ├── config/               # Notification service configuration
    │   ├── utils/                # Nodemailer transporter and templates
    │   └── app.js
    ├── server.js                 # Entry point (Port 3001)
    └── package.json
```

---

## 1. Auth Service (`Backend/Auth`)

Handles account registration, login verification, password resets with time-limited OTPs, Google OAuth 2.0 integration, and event emission to RabbitMQ.

### Configuration (`Backend/Auth/.env`)
```env
PORT=3000
MONGO_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/JobLystic_Auth
JWT_SECRET=your_jwt_secret_key
GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:3000/api/auth/google/callback
FRONTEND_URL=http://localhost:5173
RABBITMQ_URI=amqp://localhost:5672
EMAIL_USER=your_email@gmail.com
GOOGLE_REFRESH_TOKEN=your_oauth_refresh_token
```

### API Endpoints

#### Authentication & Profile
- `POST /api/auth/register`
  - **Body**: `{ "Fullname": { "firstname": "string", "lastname": "string" }, "email": "user@example.com", "password": "password123" }`
  - **Action**: Creates user, sets HTTP-only `token` cookie, publishes `user_registered` event to RabbitMQ.
- `POST /api/auth/login`
  - **Body**: `{ "email": "user@example.com", "password": "password123" }`
  - **Action**: Verifies credentials, sets HTTP-only `token` cookie, publishes `user_logged_in` event to RabbitMQ.
- `POST /api/auth/logout` *(Protected)*
  - **Action**: Clears `token` cookie.
- `GET /api/auth/getme` *(Protected)*
  - **Action**: Returns the authenticated profile and a one-day AI-scoped access token.
- `GET /api/auth/ai-session` *(AI bearer token)*
  - **Action**: Restores the frontend profile from the OAuth/access-token handoff.
- `POST /api/auth/update` *(Protected)*
  - **Body**: Optional `Fullname`, `password`, and/or `profileImage` fields.
  - **Action**: Updates the authenticated user's profile and returns safe profile data.

#### Google OAuth 2.0
- `GET /api/auth/google` — Initiates Google sign-in consent screen.
- `GET /api/auth/google/callback` — Google OAuth redirect handler; issues an HTTP-only cookie and redirects to `FRONTEND_URL` with a one-day AI token in the URL fragment.

#### Password Recovery Flow
- `POST /api/auth/forgot-password` — Sends 6-digit OTP to user's registered email.
- `POST /api/auth/verify-reset-otp` — Validates supplied OTP and expiration.
- `POST /api/auth/reset-password` — Updates password with newly provided secret.

Set `FRONTEND_URL` to the frontend origin in deployed environments. The frontend
uses `VITE_AUTH_API_URL` to select the Auth service URL; it defaults to
`http://localhost:3000`.
Set `PORT` when the hosting provider supplies one automatically.
Set `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=none` only when Auth and Frontend
use separate cross-site HTTPS origins; otherwise retain the defaults.
The AI and Auth services must use the same `JWT_SECRET`. Auth issues a short-lived,
AI-scoped bearer token for the separately hosted AI REST and Socket.IO services;
the browser's Auth cookie is host-scoped and is not sent to the AI hostname.
For the Render frontend Static Site, configure a rewrite from `/*` to
`/index.html` so direct React Router URLs do not return 404.
The Notification service exposes `/health` (also `/`) for deployment health checks
and only starts listening after connecting to RabbitMQ and registering consumers.

### Running & Testing Auth Service
```bash
cd Backend/Auth
npm install
npm run dev      # Runs with nodemon on port 3000
npm test         # Executes Jest test suite
```

---

## 2. AI Service (`Backend/Ai`)

Integrates with Google Gemini, Puppeteer, Octokit, and Firecrawl to provide deep job-fit analysis, interview preparation materials, and tailored resume compilation.

### Configuration (`Backend/Ai/.env`)
```env
PORT=3002
MONGO_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/JobLystic_Ai
JWT_SECRET=your_jwt_secret_key    # Must match Auth Service JWT_SECRET
GEMINI_API_KEY=your_gemini_api_key
GEMINI_INPUT_TOKENS_PER_MINUTE=200000 # Estimated per-process TPM cap; keep below the provider quota
GEMINI_REQUESTS_PER_MINUTE=12 # Per-process RPM cap; keep below the provider quota
GEMINI_DIAGNOSTIC_MODE=false # Development only; temporarily bypasses local resume Gemini limits
GITHUB_API=your_github_personal_access_token
FIRECRAWL_API=your_firecrawl_api_key
```

Gemini requests use per-model process-local rolling RPM/TPM limits (12 RPM and
200,000 estimated TPM by default), with up to three concurrent requests per
model. Input is estimated at approximately four characters per token and
reconciled with provider token metadata after a response. These limits are
configurable and should remain below the quota shown for the actual model.
They cannot account for requests from other application processes or clients
using the same Google project/key. HTTP 429, temporary 503, and retryable
network failures receive at most three bounded attempts with jitter and
provider retry-delay information when available. If retries are exhausted,
the API returns a classified error. Identical requests are coalesced and
successful Gemini responses are cached in memory for 15 minutes. Unchanged
report inputs, available-project results, and generated resumes are also
reused from MongoDB.

For development/testing, Gemini request usage is saved in the isolated
`geminiusages_test` collection in the database selected by `MONGO_URI`. Open
that database in MongoDB Compass and select `geminiusages_test` to inspect
records. Tracking is disabled automatically when `NODE_ENV=production`; set
`GEMINI_USAGE_TRACKING_ENABLED=false` to disable it in development as well.
Cached or coalesced requests do not create extra records because they do not
make additional Gemini API calls.

To profile resume generation locally, set `RESUME_GENERATION_TIMING=true`.
The AI service logs stage names and durations (report/cache lookups, company
and role research, Firecrawl, Gemini, PDF rendering, MongoDB save, and total
request time). Gemini logs also separate input-token-budget wait, request-slot
wait, and provider request time, without logging prompts or candidate data.
These logs are disabled in production.
Gemini requests and Puppeteer HTML loading each allow up to 120 seconds;
timeouts do not override a Gemini quota response.
When Gemini returns HTTP 429, the AI service honors the provider's
`Retry-After` cooldown and rejects repeat requests locally until it expires;
the resume UI shows the remaining wait and disables the generate button.
For a one-off local diagnosis, set `GEMINI_DIAGNOSTIC_MODE=true` and restart
the AI service. This skips the local token budget, concurrency queue, cooldown,
and internal retries for resume/company/role Gemini calls. Google quota limits
and the 120-second client timeout still apply; turn the flag back off after
the test. The mode is ignored in production.

### Core Pipeline & Modules
1. **Resume Text Extraction (`pdf-parse`)**: Extracts raw text from candidate's PDF document.
2. **AI Report Engine (`Report/AnalyzeReport.Service.js`)**:
   - Compares resume text, self-description, and target job description using Google Gemini.
   - Enforces strict Zod schema validation for structured JSON generation:
     - **Overall Readiness**: Score (0-100), level (Beginner/Intermediate/Advanced), multi-dimensional scores (role alignment, skill coverage, technical knowledge, practical ability).
     - **Company Readiness**: Environment-specific alignment (Startup, Product-based, Service-based, Enterprise, Consulting).
     - **Skill Gaps**: Detailed delta analysis with severity (`low`, `medium`, `high`), current vs. required level, reasons, missing concepts, and action steps.
     - **Preparation Roadmap**: Phased task schedules with estimated completion minutes.
     - **Interview Questions**: Technical and behavioral interview questions with interviewer intentions and recommended responses.
3. **ATS-Compliant Resume Generator (`AiResume/GenerateResumePdf.Service.js`)**:
   - Synthesizes candidate experience against target role requirements into clean semantic HTML.
   - Uses headless **Puppeteer** to compile print-ready A4 PDF resumes.
4. **Project Code & Deployment Audits (`ProjectAnalyze/ProjectAnalyze.Service.js`)**:
   - **GitHub Auditing (`@octokit/rest`)**: Inspects repository architecture patterns, code quality, security considerations, and scalability.
   - **Live URL Crawling (`firecrawl`)**: Inspects deployed web apps for UI/UX quality, responsive navigation, accessibility, and performance findings.

### API Endpoints
- `POST /api/report/interview-report` *(Protected, multipart/form-data)*
  - **Form Fields**: `resume` (PDF file, max 3MB), `jobDescription` (string), `SelfDescription` (string).
  - **Response**: `201 Created` with full interview report JSON and assigned `_id`.
    Repeating a request with the same resume file, job description, and self-description returns the saved report instead of regenerating it.
- `GET /api/report/all-reports` *(Protected)*
  - **Response**: List of saved reports for the authenticated user (sorted by date descending).
- `GET /api/report/report/:reportId` *(Protected)*
  - **Response**: Complete report details by ID.
- `PATCH /api/report/report/:reportId/metadata` *(Protected)*
  - **Response**: Updates the report title, target role, and resume title.
- `GET /api/report/ai-library` *(Protected)*
  - **Response**: AI-generated resumes and project analyses for the authenticated user.
- `POST /api/report/resume/pdf/:reportId` *(Protected)*
  - **Response**: Generates and streams tailored PDF resume (`application/pdf`) and stores buffer in MongoDB.
- `GET /api/report/resume/pdf/:reportId` *(Protected)*
  - **Response**: Streams the previously generated PDF resume (`application/pdf`).
- `POST /api/report/:reportId/analyze-projects` *(Protected)*
  - **Body**: `{ "projectName": "string", "source": "github" | "deployed" }`
  - **Response**: Analyzes and stores the selected project's GitHub repository or deployed site.
- `GET /api/report/:reportId/available-projects` *(Protected)*
  - **Response**: Lists resume projects and any matched repository/deployment links.
- `GET /api/report/:reportId/analyze-projects` *(Protected)*
  - **Response**: Retrieves the saved project analysis for the selected report.

Interview preparation reports, project analyses, and generated resume PDFs are stored independently. Project analyses and resume PDFs reference their report and user; existing MongoDB documents are not migrated or modified by this architecture.

### Running AI Service
```bash
cd Backend/Ai
npm install
npm run dev      # Runs with nodemon on port 3002
```

---

## 3. Notification Service (`Backend/Notification`)

Asynchronous background worker consuming domain events published to RabbitMQ. Ensures non-blocking email delivery.

### Configuration (`Backend/Notification/.env`)
```env
PORT=3001
JWT_SECRET=your_jwt_secret_key
RABBITMQ_URI=amqp://localhost:5672
EMAIL_USER=your_email@gmail.com
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_CALLBACK_URL=http://localhost:3000/api/auth/google/callback
GOOGLE_REFRESH_TOKEN=your_oauth_refresh_token
```

### Event Handlers (`src/brokers/listener.js`)
- **`user_registered`**:
  - Payload: `{ email, Fullname: { firstname, lastname } }`
  - Action: Renders welcome template with platform introduction and sends via Nodemailer.
- **`user_logged_in`**:
  - Payload: `{ email, Fullname: { firstname, lastname } }`
  - Action: Dispatches security login alert with timestamp and account details.

### Running Notification Service
```bash
cd Backend/Notification
npm install
npm run dev      # Runs with nodemon on port 3001
```

---

## RabbitMQ Message Broker Flow

1. RabbitMQ server must be accessible (e.g., via Docker: `docker run -d -p 5672:5672 -p 15672:15672 rabbitmq:3-management`).
2. Auth Service publishes events to queues with durable persistence.
3. Notification Service subscribes to queues, acknowledges (`ack`) messages upon successful email processing, and logs errors safely.

---

## Development Setup (Quick Start)

Run each service in a separate terminal:

```bash
# Terminal 1: Auth Service (Port 3000)
cd Backend/Auth
npm install
npm run dev

# Terminal 2: AI Service (Port 3002)
cd Backend/Ai
npm install
npm run dev

# Terminal 3: Notification Service (Port 3001)
cd Backend/Notification
npm install
npm run dev
```

## Docker

Build each backend service from its own directory context:

```bash
docker build -t joblystic-auth ./Backend/Auth
docker build -t joblystic-ai ./Backend/Ai
docker build -t joblystic-notification ./Backend/Notification
```

Run a service with its local environment file, for example:

```bash
docker run --rm --env-file Backend/Auth/.env -e PORT=3000 -p 3000:3000 joblystic-auth
```

Repeat with `Backend/Ai/.env` and port `3002`, or `Backend/Notification/.env`
and port `3001`. Environment files are excluded from image builds and must be
provided at runtime. Inside a container, `localhost` refers to that container;
set `RABBITMQ_URI` to the broker's reachable container hostname or hosted URI.
The AI image includes the system libraries required by Puppeteer.

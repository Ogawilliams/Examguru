# ExamGuru

ExamGuru is an offline examination management platform designed for subject-based CBT and CA-OSCE examinations.

## Project status

ExamGuru is an active prototype for CBT and CA-OSCE administration. Review [Supervisor review](docs/SUPERVISOR_REVIEW.md) and [Production readiness notes](backend/PRODUCTION_READINESS_README.md) before use with real examinations. Complete the security, deployment, and acceptance work described there before production use.

## Technology and project settings

- Database: PostgreSQL
- Initial server host: Windows
- Interface: black, blue and silver
- Biometric verification: excluded

## Current scope

- ASP.NET Core API scaffold
- PostgreSQL/Entity Framework configuration
- Administrator login foundation
- Role and permission entities
- Institution, programme, subject and candidate entities
- Audit logging foundation
- React administrator interface scaffold
- Docker Compose deployment for PostgreSQL and API

## Run locally with Docker

1. Install Docker Desktop and start it.
2. Copy `deployment/.env.example` to `deployment/.env` and replace both placeholder secrets with unique values.
3. From the `deployment` directory, run `docker compose up --build`.
4. The API is available at `http://localhost:8080`. Swagger is enabled only in Development and LoadTest environments.

The API requires a PostgreSQL connection string and JWT issuer, audience, signing key, and an initial administrator password (`Admin__InitialPassword`). The first startup creates the `admin` account using that password; change it after first login. Never commit `.env` or production secrets. For direct local API runs, use .NET user secrets or environment variables.

## Frontend portals

The active portals are in `frontend/AdminPortal`, `frontend/CandidatePortal`, and `frontend/ExaminerPortal`. Install Node.js, then run `npm ci` and `npm run dev` in a portal directory. Vite proxies currently expect the API at `http://localhost:5000` for local development.

## Build and validation

See [Windows setup](docs/WINDOWS_SETUP.md) for prerequisites and further guidance. Build and review all portals and the API before relying on this project.

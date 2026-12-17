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

## Start with one click on Windows

1. Install and start Docker Desktop.
2. Double-click `Start-ExamGuru.bat`.
3. On first start, save the generated administrator password shown in the launcher window.

The launcher creates private local settings, builds and starts PostgreSQL, the API, and all three portals, then opens them in your browser. Admin: `http://localhost:8081`, Candidate: `http://localhost:8082`, Examiner: `http://localhost:8083`. To stop the stack, double-click `Stop-ExamGuru.bat`. Your exam data remains in a Docker volume when you stop the app.

The API health endpoint is `http://localhost:8080/health/live`. Swagger is enabled only in Development and LoadTest environments.

The first startup creates the `admin` account using the generated password; change it after first login. Never share or commit `deployment/.env` or production secrets. For direct local API runs, use .NET user secrets or environment variables.

## Frontend portals

For development without Docker, the active portals are in `frontend/AdminPortal`, `frontend/CandidatePortal`, and `frontend/ExaminerPortal`. Install Node.js, then run `npm ci` and `npm run dev` in a portal directory. Vite proxies currently expect the API at `http://localhost:5000` for local development.

## Build and validation

See [Windows setup](docs/WINDOWS_SETUP.md) for prerequisites and further guidance. Build and review all portals and the API before relying on this project.

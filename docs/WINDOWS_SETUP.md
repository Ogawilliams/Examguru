# Windows development setup

1. Install Visual Studio 2022 with the ASP.NET and web development workload.
2. Install .NET 8 SDK.
3. Install Docker Desktop and enable Linux containers.
4. Install Node.js 22 or later.
5. Copy `deployment/.env.example` to `deployment/.env` and replace all three placeholder values with unique secrets. Never commit `.env`.
6. Open PowerShell in the project folder and run:

```powershell
cd deployment
docker compose up --build
```

7. Open the API documentation at `http://localhost:8080/swagger`.
## Administrator interface

```powershell
cd frontend/AdminPortal
npm install
npm run dev
```

The API runs existing migrations and seeds initial data on startup. Review the seeder and change any seeded credentials before use.

# ExamGuru 300-Candidate Production Readiness

This bundle is a conservative hardening pass over the working backend. It does **not** redesign CBT, CAOSCE, answer saving, submission, Admin, or Candidate workflows.

## What changed

1. **Fail-closed Demo/LoadTest isolation**
   - `LoadTest` environment starts only when `DemoMode:Enabled=true` and the PostgreSQL database name contains `loadtest` or `demo`.
   - Development/Production/normal environments refuse to start if DemoMode is enabled or if the configured database name looks like a demo/load-test database.
   - The demo controller itself now also requires the ASP.NET environment to be exactly `LoadTest`.

2. **Production JWT safety**
   - Production refuses the known development JWT signing-key pattern.
   - Supply the real production signing key using `Jwt__SigningKey` rather than committing it to source control.

3. **Production logging profile**
   - Added `appsettings.Production.json` with Warning-level framework/database command logging and the already-tested performance settings.

4. **Performance behavior preserved**
   - EF DbContext pooling, PostgreSQL command timeout/retry, response compression, health endpoints, and the three CBT performance indexes remain in place.
   - Candidate password hashing was **not weakened** to improve the synthetic 300-at-once login benchmark. The simultaneous login test succeeded 300/300; its latency is largely consistent with doing many secure password verifications concurrently.
   - Submission code was not changed because the synchronized 300-candidate submission surge succeeded 300/300 with strong latency.

## Important security action before a real examination

The uploaded project currently contains a database password and a development JWT signing key in `appsettings.json`. They were deliberately not repeated in this guide. Before production use, rotate both values and supply production secrets through environment variables or another private configuration mechanism.

Do not publish or share the current `appsettings.json` outside the trusted server environment.

## Step 1 - Back up

Keep a complete copy of your currently working `backend` folder before replacing it.

## Step 2 - Replace and build

From the ExamGuru root folder:

```powershell
dotnet build backend\ExamGuru.Api
```

The build must say `Build succeeded` before continuing.

## Step 3 - Verify LoadTest safety

Use the same LoadTest variables you already use. The important requirements are:

```powershell
$env:ASPNETCORE_ENVIRONMENT = "LoadTest"
$env:DOTNET_ENVIRONMENT = "LoadTest"
$env:ConnectionStrings__DefaultConnection = "<your examguru_loadtest connection string>"
$env:DemoMode__Key = "<your private demo key>"
```

Then start the API normally. `/api/demo-load-test/status` should work and report the disposable load-test database.

### Safety check

If LoadTest is accidentally pointed at the official `examguru` database, the API should now refuse to start with `SAFETY STOP`. That is intentional.

## Step 4 - Normal official mode

Close the LoadTest PowerShell window (or remove its environment variables) before starting the official server. Never reuse a shell that still has LoadTest variables set.

For a production deployment, set:

```powershell
$env:ASPNETCORE_ENVIRONMENT = "Production"
$env:DOTNET_ENVIRONMENT = "Production"
$env:ConnectionStrings__DefaultConnection = "<official PostgreSQL connection string>"
$env:Jwt__SigningKey = "<new private production signing key>"
```

The official database name must not contain `demo` or `loadtest`.

## Step 5 - Health verification

After startup:

```powershell
Invoke-RestMethod http://localhost:5000/health/live
Invoke-RestMethod http://localhost:5000/health/ready
```

Both should return a healthy/ready result.

## Recommended final acceptance sequence

After the replacement builds and starts correctly, run these checks in order:

1. Normal Admin login and one Candidate login in the normal environment.
2. CBT: load/start, save a few answers, navigate, heartbeat, submit.
3. CAOSCE smoke test of the workflows you currently use.
4. Restart in the isolated LoadTest environment/database.
5. Re-run 300 realistic candidates.
6. Re-run 300 login-surge candidates.
7. Re-run 300 submission-surge candidates.

Do not run synthetic load tests against the official examination database.

## What was intentionally left unchanged

- CBT and CAOSCE domain behavior.
- Candidate answer/submission logic.
- Existing database migrations and automatic migration/seeding behavior.
- Password hashing strength.
- Existing LAN HTTP deployment behavior.

These areas are working and were not changed without evidence that a change was necessary.

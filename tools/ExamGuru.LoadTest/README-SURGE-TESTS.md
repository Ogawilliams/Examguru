# ExamGuru Load Test - Surge Scenarios

This replacement keeps the existing `realistic` scenario and adds/strengthens two dedicated surge scenarios.

## login-surge
All virtual candidates wait until every candidate task is ready, then the login gate releases them together. This isolates a synchronized login event much better than shortening the normal ramp.

Example:
`dotnet run --project tools/ExamGuru.LoadTest --configuration Release -- --url http://localhost:5000 --users 300 --password ExamGuruDemo123! --scenario login-surge --answers 30 --think-ms 250`

## submission-surge
Candidates follow the normal exam workflow first. After answering, every successful candidate waits at a submission barrier. When all candidates are ready, they submit together.

Example:
`dotnet run --project tools/ExamGuru.LoadTest --configuration Release -- --url http://localhost:5000 --users 300 --password ExamGuruDemo123! --scenario submission-surge --answers 30 --ramp-seconds 30 --think-ms 250`

## Safety improvement
If a candidate fails before a surge barrier, the barrier is released with an error instead of leaving the remaining candidates waiting indefinitely.

## Optional helper
`run-critical-surges.ps1` resets/seeds demo data and runs the 300-candidate login and submission surge tests in sequence. Pass your demo key as a parameter instead of saving it in the file.

param(
    [string]$BaseUrl = "http://localhost:5000",
    [string]$DemoKey = "CHANGE-THIS-DEMO-KEY",
    [string]$Password = "ExamGuruDemo123!",
    [int]$Users = 300,
    [int]$Answers = 30
)

$ErrorActionPreference = "Stop"
$project = Join-Path $PSScriptRoot "ExamGuru.LoadTest.csproj"

function Reset-And-Seed([int]$count) {
    Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/demo-load-test/reset" -Headers @{ "X-ExamGuru-Demo-Key" = $DemoKey } | Out-Null
    Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/demo-load-test/seed" -Headers @{ "X-ExamGuru-Demo-Key" = $DemoKey } -ContentType "application/json" -Body (@{ candidateCount=$count; questionCount=50; password=$Password } | ConvertTo-Json) | Out-Null
}

Write-Host "`n============================================================"
Write-Host "LOGIN SURGE: $Users candidates released together"
Write-Host "============================================================"
Reset-And-Seed $Users
dotnet run --project $project --configuration Release -- --url $BaseUrl --users $Users --password $Password --scenario login-surge --answers $Answers --think-ms 250
if ($LASTEXITCODE -ne 0) { throw "Login surge failed." }

Write-Host "`n============================================================"
Write-Host "SUBMISSION SURGE: $Users candidates synchronized at submit"
Write-Host "============================================================"
Reset-And-Seed $Users
dotnet run --project $project --configuration Release -- --url $BaseUrl --users $Users --password $Password --scenario submission-surge --answers $Answers --ramp-seconds 30 --think-ms 250
if ($LASTEXITCODE -ne 0) { throw "Submission surge failed." }

Write-Host "`nCritical surge tests completed successfully."

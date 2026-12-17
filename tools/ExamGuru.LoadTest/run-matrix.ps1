param(
    [string]$BaseUrl = "http://localhost:5000",
    [string]$DemoKey = "CHANGE-THIS-DEMO-KEY",
    [string]$Password = "ExamGuruDemo123!",
    [int]$Answers = 30
)

$ErrorActionPreference = "Stop"
$project = Join-Path $PSScriptRoot "ExamGuru.LoadTest.csproj"
$levels = @(50,100,150,200,250,300,350)

function Seed-Demo([int]$count) {
    Invoke-RestMethod -Method Post `
        -Uri "$BaseUrl/api/demo-load-test/seed" `
        -Headers @{ "X-ExamGuru-Demo-Key" = $DemoKey } `
        -ContentType "application/json" `
        -Body (@{ candidateCount=$count; questionCount=50; password=$Password } | ConvertTo-Json) | Out-Null
}

foreach ($users in $levels) {
    Write-Host "`n============================================================"
    Write-Host "REALISTIC TEST: $users candidates"
    Write-Host "============================================================"
    Seed-Demo $users
    dotnet run --project $project --configuration Release -- `
        --url $BaseUrl --users $users --password $Password `
        --scenario realistic --answers $Answers --ramp-seconds 30 --think-ms 250
    if ($LASTEXITCODE -ne 0) { throw "Realistic test failed at $users candidates." }
}

Write-Host "`n============================================================"
Write-Host "LOGIN SURGE: 350 candidates"
Write-Host "============================================================"
Seed-Demo 350
dotnet run --project $project --configuration Release -- `
    --url $BaseUrl --users 350 --password $Password `
    --scenario login-surge --answers $Answers --think-ms 100
if ($LASTEXITCODE -ne 0) { throw "Login surge failed." }

Write-Host "`n============================================================"
Write-Host "SUBMISSION SURGE: 350 candidates"
Write-Host "============================================================"
Seed-Demo 350
dotnet run --project $project --configuration Release -- `
    --url $BaseUrl --users 350 --password $Password `
    --scenario submission-surge --answers $Answers --ramp-seconds 15 --think-ms 100
if ($LASTEXITCODE -ne 0) { throw "Submission surge failed." }

Write-Host "`nAll matrix tests completed successfully."

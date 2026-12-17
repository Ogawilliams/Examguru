using ExamGuru.Domain.Entities;
using ExamGuru.Domain.Enums;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

/// <summary>
/// Creates disposable CBT load-test data. This controller is disabled unless
/// DemoMode:Enabled=true AND the configured PostgreSQL database name contains
/// "demo" or "loadtest". This prevents test data being created in an official DB.
/// </summary>
[ApiController]
[Route("api/demo-load-test")]
public sealed class DemoLoadTestController(
    ExamGuruDbContext db,
    IConfiguration configuration,
    IWebHostEnvironment environment,
    IPasswordHasher<Candidate> candidateHasher) : ControllerBase
{
    private const string Prefix = "LOADTEST_";

    [HttpGet("status")]
    public IActionResult Status()
    {
        var guard = GetGuardStatus();
        return guard.Allowed
            ? Ok(new { enabled = true, database = guard.DatabaseName, prefix = Prefix })
            : NotFound();
    }

    [HttpPost("seed")]
    public async Task<IActionResult> Seed(
        [FromBody] DemoSeedRequest request,
        [FromHeader(Name = "X-ExamGuru-Demo-Key")] string? suppliedKey,
        CancellationToken ct)
    {
        var guardResult = ValidateGuard(suppliedKey);
        if (guardResult is not null) return guardResult;

        var count = Math.Clamp(request.CandidateCount, 1, 500);
        var questionCount = Math.Clamp(request.QuestionCount, 10, 100);
        var password = string.IsNullOrWhiteSpace(request.Password)
            ? "ExamGuruDemo123!"
            : request.Password;

        await DeleteDemoDataAsync(ct);

        var institution = new Institution
        {
            Name = "LOAD TEST Institution",
            Code = Prefix + "INST",
            IsActive = true
        };
        var programme = new Programme
        {
            Name = "LOAD TEST Programme",
            Code = Prefix + "PROG",
            IsActive = true
        };
        db.Institutions.Add(institution);
        db.Programmes.Add(programme);

        var period = new ExaminationPeriod
        {
            Name = "LOAD TEST Period",
            Year = DateTime.UtcNow.Year,
            StartDate = DateOnly.FromDateTime(DateTime.UtcNow.Date.AddDays(-1)),
            EndDate = DateOnly.FromDateTime(DateTime.UtcNow.Date.AddDays(30)),
            Status = "Active"
        };
        db.ExaminationPeriods.Add(period);

        var subject = new Subject
        {
            ProgrammeId = programme.Id,
            Name = "LOAD TEST Subject",
            Code = Prefix + "SUBJ",
            PassMarkPercentage = 50,
            MaximumScore = questionCount,
            IsActive = true
        };
        db.Subjects.Add(subject);

        var topic = new SubjectTopic
        {
            SubjectId = subject.Id,
            TopicName = "LOAD TEST Topic",
            TopicCode = Prefix + "TOPIC",
            DisplayOrder = 1,
            IsActive = true
        };
        db.SubjectTopics.Add(topic);

        for (var q = 1; q <= questionCount; q++)
        {
            var question = new Question
            {
                SubjectId = subject.Id,
                SubjectTopicId = topic.Id,
                QuestionText = $"LOAD TEST question {q}: select an option.",
                QuestionType = "SingleChoice",
                DifficultyLevel = "Moderate",
                MaximumMark = 1,
                Status = "Approved",
                IsActive = true
            };
            for (var o = 1; o <= 4; o++)
            {
                question.Options.Add(new QuestionOption
                {
                    OptionText = $"Option {o}",
                    DisplayOrder = o,
                    IsCorrect = o == 1
                });
            }
            db.Questions.Add(question);
        }

        var examination = new Examination
        {
            ExaminationPeriodId = period.Id,
            SubjectId = subject.Id,
            Name = "LOAD TEST CBT Examination",
            Code = Prefix + "CBT",
            DurationMinutes = 120,
            TotalQuestions = questionCount,
            PassMarkPercentage = 50,
            RandomizeQuestions = true,
            RandomizeOptions = true,
            Status = "Active"
        };
        db.Examinations.Add(examination);

        for (var i = 1; i <= count; i++)
        {
            var candidate = new Candidate
            {
                ExaminationNumber = $"LT{i:0000}",
                RegistrationNumber = $"{Prefix}REG{i:0000}",
                FirstName = "Load",
                LastName = $"Candidate{i:0000}",
                InstitutionId = institution.Id,
                ProgrammeId = programme.Id,
                ExaminationPeriodId = period.Id,
                EligibilityStatus = CandidateEligibilityStatus.Eligible,
                Status = "Active",
                MustChangePassword = false
            };
            candidate.PasswordHash = candidateHasher.HashPassword(candidate, password);
            db.Candidates.Add(candidate);
            db.ExaminationCandidates.Add(new ExaminationCandidate
            {
                ExaminationId = examination.Id,
                CandidateId = candidate.Id,
                Status = "Pending"
            });
        }

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            message = "Disposable load-test data created.",
            candidates = count,
            questions = questionCount,
            examinationCode = examination.Code,
            examinationNumbers = new { first = "LT0001", last = $"LT{count:0000}" },
            password
        });
    }

    [HttpPost("reset")]
    public async Task<IActionResult> Reset(
        [FromHeader(Name = "X-ExamGuru-Demo-Key")] string? suppliedKey,
        CancellationToken ct)
    {
        var guardResult = ValidateGuard(suppliedKey);
        if (guardResult is not null) return guardResult;

        await DeleteDemoDataAsync(ct);
        return Ok(new { message = "All ExamGuru LOAD TEST data was removed from the demo database." });
    }

    private IActionResult? ValidateGuard(string? suppliedKey)
    {
        var guard = GetGuardStatus();
        if (!guard.Allowed) return NotFound();

        var configuredKey = configuration["DemoMode:Key"];
        if (string.IsNullOrWhiteSpace(configuredKey) ||
            !string.Equals(configuredKey, suppliedKey, StringComparison.Ordinal))
        {
            return Unauthorized(new { message = "Invalid demo key." });
        }
        return null;
    }

    private (bool Allowed, string DatabaseName) GetGuardStatus()
    {
        if (!environment.IsEnvironment("LoadTest") ||
            !configuration.GetValue<bool>("DemoMode:Enabled"))
            return (false, string.Empty);

        var databaseName = db.Database.GetDbConnection().Database ?? string.Empty;
        var safeName = databaseName.Contains("demo", StringComparison.OrdinalIgnoreCase) ||
                       databaseName.Contains("loadtest", StringComparison.OrdinalIgnoreCase);
        return (safeName, databaseName);
    }

    private async Task DeleteDemoDataAsync(CancellationToken ct)
    {
        var candidateIds = await db.Candidates
            .Where(x => x.ExaminationNumber.StartsWith("LT") &&
                        x.RegistrationNumber != null &&
                        x.RegistrationNumber.StartsWith(Prefix))
            .Select(x => x.Id)
            .ToListAsync(ct);

        var examinationIds = await db.Examinations
            .Where(x => x.Code.StartsWith(Prefix))
            .Select(x => x.Id)
            .ToListAsync(ct);

        var allocationIds = await db.ExaminationCandidates
            .Where(x => candidateIds.Contains(x.CandidateId) || examinationIds.Contains(x.ExaminationId))
            .Select(x => x.Id)
            .ToListAsync(ct);

        var sessionIds = await db.ExaminationSessions
            .Where(x => allocationIds.Contains(x.ExaminationCandidateId))
            .Select(x => x.Id)
            .ToListAsync(ct);

        await db.CandidateAnswers.Where(x => sessionIds.Contains(x.ExaminationSessionId)).ExecuteDeleteAsync(ct);
        await db.ExaminationSessionQuestions.Where(x => sessionIds.Contains(x.ExaminationSessionId)).ExecuteDeleteAsync(ct);
        await db.ExaminationSessions.Where(x => sessionIds.Contains(x.Id)).ExecuteDeleteAsync(ct);
        await db.ExaminationCandidates.Where(x => allocationIds.Contains(x.Id)).ExecuteDeleteAsync(ct);
        await db.Candidates.Where(x => candidateIds.Contains(x.Id)).ExecuteDeleteAsync(ct);
        await db.Examinations.Where(x => examinationIds.Contains(x.Id)).ExecuteDeleteAsync(ct);

        var subjectIds = await db.Subjects.Where(x => x.Code.StartsWith(Prefix)).Select(x => x.Id).ToListAsync(ct);
        await db.QuestionOptions.Where(x => subjectIds.Contains(x.Question.SubjectId)).ExecuteDeleteAsync(ct);
        await db.Questions.Where(x => subjectIds.Contains(x.SubjectId)).ExecuteDeleteAsync(ct);
        await db.SubjectTopics.Where(x => subjectIds.Contains(x.SubjectId)).ExecuteDeleteAsync(ct);
        await db.Subjects.Where(x => subjectIds.Contains(x.Id)).ExecuteDeleteAsync(ct);
        await db.Programmes.Where(x => x.Code.StartsWith(Prefix)).ExecuteDeleteAsync(ct);
        await db.Institutions.Where(x => x.Code.StartsWith(Prefix)).ExecuteDeleteAsync(ct);
        await db.ExaminationPeriods.Where(x => x.Name.StartsWith("LOAD TEST ")).ExecuteDeleteAsync(ct);
    }
}

public sealed class DemoSeedRequest
{
    public int CandidateCount { get; set; } = 350;
    public int QuestionCount { get; set; } = 50;
    public string? Password { get; set; }
}

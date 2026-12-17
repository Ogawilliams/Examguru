using System.Security.Claims;
using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/caosce-research-projects")]
[Authorize(Roles = "Examiner,SuperAdministrator,CentreAdministrator")]
public sealed class CaosceResearchProjectsController(ExamGuruDbContext db) : ControllerBase
{
    [HttpGet("my-examinations")]
    public async Task<IActionResult> GetMyExaminations(CancellationToken ct)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue) return Unauthorized(new { message = "User identity could not be determined." });

        var query = db.CaosceExaminations.AsNoTracking().AsQueryable();
        if (!IsAdministrator())
            query = query.Where(x => x.ResearchProjectExaminerUserId == userId.Value);

        var rows = await query
            .OrderByDescending(x => x.ExaminationDate)
            .Select(x => new
            {
                x.Id, x.Name, x.Code, x.Status, x.ExaminationDate, x.ProgrammeId,
                ProgrammeName = x.Programme.Name,
                x.ResearchProjectMaximumScore,
                x.ResearchProjectExaminerUserId,
                ResearchProjectExaminerName = x.ResearchProjectExaminerUser != null ? x.ResearchProjectExaminerUser.FullName : null,
                CandidateCount = x.CandidateAllocations.Count,
                SubmittedCount = x.ResearchProjectScores.Count(s => s.Status == "Submitted")
            })
            .ToListAsync(ct);

        return Ok(rows);
    }

    [HttpGet("examiners")]
    [Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> GetExaminers(CancellationToken ct)
    {
        var rows = await db.Users.AsNoTracking()
            .Where(x => x.IsActive && x.UserRoles.Any(ur => ur.Role.Name == "Examiner"))
            .OrderBy(x => x.FullName)
            .Select(x => new { x.Id, x.FullName, x.Username, x.Email })
            .ToListAsync(ct);
        return Ok(rows);
    }

    [HttpPut("{examinationId:guid}/configuration")]
    [Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Configure(Guid examinationId, ConfigureCaosceResearchProjectRequest request, CancellationToken ct)
    {
        var exam = await db.CaosceExaminations.SingleOrDefaultAsync(x => x.Id == examinationId, ct);
        if (exam is null) return NotFound("CAOSCE examination was not found.");
        if (!string.Equals(exam.Status, "Draft", StringComparison.OrdinalIgnoreCase))
            return Conflict("Research Project configuration can only be changed while the CAOSCE examination is Draft.");
        if (request.MaximumScore <= 0) return BadRequest("Research Project maximum score must be greater than zero.");

        var examiner = await db.Users.AsNoTracking()
            .Where(x => x.Id == request.ExaminerUserId && x.IsActive)
            .Select(x => new { x.Id, x.FullName, IsExaminer = x.UserRoles.Any(ur => ur.Role.Name == "Examiner") })
            .SingleOrDefaultAsync(ct);
        if (examiner is null || !examiner.IsExaminer) return BadRequest("The selected user is not an active Examiner.");

        exam.ResearchProjectMaximumScore = request.MaximumScore;
        exam.ResearchProjectExaminerUserId = examiner.Id;
        exam.UpdatedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        return Ok(new { exam.Id, exam.ResearchProjectMaximumScore, exam.ResearchProjectExaminerUserId, ResearchProjectExaminerName = examiner.FullName, message = "Research Project configuration saved successfully." });
    }

    [HttpGet("{examinationId:guid}/scores")]
    public async Task<IActionResult> GetScores(Guid examinationId, CancellationToken ct)
    {
        var access = await GetAccessibleExamination(examinationId, ct);
        if (access.Error is not null) return access.Error;
        var exam = access.Examination!;

        var candidates = await db.CaosceCandidateAllocations.AsNoTracking()
            .Where(x => x.CaosceExaminationId == examinationId)
            .OrderBy(x => x.Candidate.FirstName).ThenBy(x => x.Candidate.LastName)
            .Select(x => new
            {
                AllocationId = x.Id,
                x.CandidateId,
                ExaminationNumber = x.Candidate.ExaminationNumber,
                RegistrationNumber = x.Candidate.RegistrationNumber,
                CandidateName = x.Candidate.FirstName + " " + x.Candidate.LastName,
                ResearchProject = db.CaosceResearchProjectScores
                    .Where(s => s.CaosceExaminationId == examinationId && s.CandidateId == x.CandidateId)
                    .Select(s => new { s.Id, s.Score, s.Status, s.ExaminerComment, s.ExaminerUserId, ExaminerName = s.ExaminerUser.FullName, s.ScoredAtUtc, s.SubmittedAtUtc })
                    .FirstOrDefault()
            })
            .ToListAsync(ct);

        return Ok(new
        {
            exam.Id, exam.Name, exam.Code, exam.Status,
            exam.ResearchProjectMaximumScore,
            exam.ResearchProjectExaminerUserId,
            ResearchProjectExaminerName = exam.ResearchProjectExaminerUser != null ? exam.ResearchProjectExaminerUser.FullName : null,
            CandidateCount = candidates.Count,
            SubmittedCount = candidates.Count(x => x.ResearchProject != null && x.ResearchProject.Status == "Submitted"),
            Ready = candidates.Count > 0 && candidates.All(x => x.ResearchProject != null && x.ResearchProject.Status == "Submitted"),
            Candidates = candidates
        });
    }

    [HttpPut("{examinationId:guid}/scores/{candidateId:guid}")]
    public async Task<IActionResult> SaveScore(Guid examinationId, Guid candidateId, SaveCaosceResearchProjectScoreRequest request, CancellationToken ct)
    {
        var access = await GetAccessibleExamination(examinationId, ct);
        if (access.Error is not null) return access.Error;
        var exam = access.Examination!;

        if (!string.Equals(exam.Status, "Draft", StringComparison.OrdinalIgnoreCase))
            return Conflict("Research Project scores must be completed before the CAOSCE examination is activated.");
        if (!exam.ResearchProjectExaminerUserId.HasValue)
            return Conflict("A Research Project examiner has not been assigned.");
        if (request.Score < 0 || request.Score > exam.ResearchProjectMaximumScore)
            return BadRequest($"Score must be between 0 and {exam.ResearchProjectMaximumScore}.");

        var allocated = await db.CaosceCandidateAllocations.AsNoTracking()
            .AnyAsync(x => x.CaosceExaminationId == examinationId && x.CandidateId == candidateId, ct);
        if (!allocated) return BadRequest("The candidate is not allocated to this CAOSCE examination.");

        var userId = GetCurrentUserId()!.Value;
        var score = await db.CaosceResearchProjectScores.SingleOrDefaultAsync(
            x => x.CaosceExaminationId == examinationId && x.CandidateId == candidateId, ct);
        var now = DateTime.UtcNow;

        if (score is null)
        {
            score = new CaosceResearchProjectScore
            {
                CaosceExaminationId = examinationId,
                CandidateId = candidateId,
                ExaminerUserId = userId,
                Score = request.Score,
                Status = request.Submit ? "Submitted" : "Draft",
                ExaminerComment = CleanOptional(request.ExaminerComment),
                ScoredAtUtc = now,
                SubmittedAtUtc = request.Submit ? now : null
            };
            db.CaosceResearchProjectScores.Add(score);
        }
        else
        {
            if (string.Equals(score.Status, "Submitted", StringComparison.OrdinalIgnoreCase) && !IsAdministrator())
                return Conflict("A submitted Research Project score can only be corrected by an administrator.");
            score.ExaminerUserId = userId;
            score.Score = request.Score;
            score.Status = request.Submit ? "Submitted" : "Draft";
            score.ExaminerComment = CleanOptional(request.ExaminerComment);
            score.ScoredAtUtc = now;
            score.SubmittedAtUtc = request.Submit ? now : null;
            score.UpdatedAtUtc = now;
        }

        await db.SaveChangesAsync(ct);
        return Ok(new { score.Id, score.CandidateId, score.Score, MaximumScore = exam.ResearchProjectMaximumScore, score.Status, score.ExaminerComment, score.ScoredAtUtc, score.SubmittedAtUtc, message = request.Submit ? "Research Project score submitted successfully." : "Research Project score saved successfully." });
    }

    private async Task<(CaosceExamination? Examination, IActionResult? Error)> GetAccessibleExamination(Guid id, CancellationToken ct)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue) return (null, Unauthorized(new { message = "User identity could not be determined." }));
        var exam = await db.CaosceExaminations.Include(x => x.ResearchProjectExaminerUser).SingleOrDefaultAsync(x => x.Id == id, ct);
        if (exam is null) return (null, NotFound("CAOSCE examination was not found."));
        if (!IsAdministrator() && exam.ResearchProjectExaminerUserId != userId.Value) return (null, Forbid());
        return (exam, null);
    }

    private bool IsAdministrator() => User.IsInRole("SuperAdministrator") || User.IsInRole("CentreAdministrator");

    private Guid? GetCurrentUserId()
    {
        var value = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub") ?? User.FindFirstValue("userId");
        return Guid.TryParse(value, out var id) ? id : null;
    }

    private static string? CleanOptional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

public sealed class ConfigureCaosceResearchProjectRequest
{
    public decimal MaximumScore { get; set; }
    public Guid ExaminerUserId { get; set; }
}

public sealed class SaveCaosceResearchProjectScoreRequest
{
    public decimal Score { get; set; }
    public string? ExaminerComment { get; set; }
    public bool Submit { get; set; }
}

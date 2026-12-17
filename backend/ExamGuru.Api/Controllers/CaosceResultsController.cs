using System.Security.Claims;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/caosce-results")]
[Authorize]
public sealed class CaosceResultsController(
    ExamGuruDbContext db) : ControllerBase
{
    [HttpPost("recalculate/{examinationId:guid}")]
    [Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Recalculate(Guid examinationId, CancellationToken ct)
    {
        if (!await db.CaosceExaminations.AnyAsync(x => x.Id == examinationId, ct))
            return NotFound("CAOSCE examination was not found.");
        var ids = await db.CaosceCandidateAllocations.AsNoTracking()
            .Where(x => x.CaosceExaminationId == examinationId && x.Status != "Completed" &&
                x.StationSessions.Count == 6 && x.StationSessions.All(s => s.Status == "Completed"))
            .Select(x => x.Id).ToListAsync(ct);
        foreach (var id in ids) await CaosceResultCalculation.Update(db, id, ct);
        return Ok(new { checkedCandidates = ids.Count });
    }

    // =========================================================
    // ADMIN / STAFF - GET ALL CAOSCE RESULTS
    //
    // GET /api/caosce-results
    //
    // Optional:
    // ?examinationId=<guid>
    // ?candidateId=<guid>
    // =========================================================

    [HttpGet]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Examiner,Invigilator,Auditor")]
    public async Task<IActionResult> GetAll(
        [FromQuery] Guid? examinationId,
        [FromQuery] Guid? candidateId,
        CancellationToken ct)
    {
        var query =
            db.CaosceCandidateAllocations
                .AsNoTracking()
                .AsQueryable();

        if (examinationId.HasValue)
        {
            query =
                query.Where(x =>
                    x.CaosceExaminationId ==
                    examinationId.Value);
        }

        if (candidateId.HasValue)
        {
            query =
                query.Where(x =>
                    x.CandidateId ==
                    candidateId.Value);
        }

        var results =
            await query
                .OrderByDescending(x =>
                    x.CompletedAtUtc)
                .ThenBy(x =>
                    x.Candidate.FirstName)
                .ThenBy(x =>
                    x.Candidate.LastName)
                .Select(x => new
                {
                    AllocationId =
                        x.Id,

                    x.CaosceExaminationId,

                    ExaminationName =
                        x.CaosceExamination.Name,

                    ExaminationCode =
                        x.CaosceExamination.Code,

                    ExaminationDate =
                        x.CaosceExamination
                            .ExaminationDate,

                    Venue =
                        x.CaosceExamination
                            .Venue,

                    PassMarkPercentage =
                        x.CaosceExamination
                            .PassMarkPercentage,

                    x.CandidateId,

                    ExaminationNumber =
                        x.Candidate
                            .ExaminationNumber,

                    RegistrationNumber =
                        x.Candidate
                            .RegistrationNumber,

                    CandidateName =
                        x.Candidate.FirstName +
                        " " +
                        x.Candidate.LastName,

                    x.Status,

                    x.Score,

                    x.MaximumScore,

                    x.PercentageScore,

                    x.HasPassed,

                    x.IsResultPublished,

                    x.ResultPublishedAtUtc,

                    x.CompletedAtUtc,

                    TotalStations =
                        x.StationSessions.Count,

                    CompletedStations =
                        x.StationSessions.Count(s =>
                            s.Status ==
                            "Completed"),

                    PassedStations =
                        x.StationSessions.Count(s =>
                            s.Status ==
                                "Completed" &&
                            s.HasPassed),

                    FailedStations =
                        x.StationSessions.Count(s =>
                            s.Status ==
                                "Completed" &&
                            !s.HasPassed),

                    QuestionStations =
                        x.StationSessions.Count(s =>
                            s.CaosceStation
                                .StationType ==
                            "Question"),

                    ProcedureStations =
                        x.StationSessions.Count(s =>
                            s.CaosceStation
                                .StationType ==
                            "Procedure"),

                    CriticalFailure =
                        x.StationSessions
                            .SelectMany(s =>
                                s.ChecklistScores)
                            .Any(score =>
                                score
                                    .CriticalItemFailed),

                    x.CreatedAtUtc,

                    x.UpdatedAtUtc
                })
                .ToListAsync(ct);

        return Ok(results);
    }

    // =========================================================
    // ADMIN / STAFF - GET RESULT SUMMARY
    //
    // GET /api/caosce-results/{allocationId}
    // =========================================================

    [HttpGet("{allocationId:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Examiner,Invigilator,Auditor")]
    public async Task<IActionResult> GetById(
        Guid allocationId,
        CancellationToken ct)
    {
        var result =
            await db.CaosceCandidateAllocations
                .AsNoTracking()
                .Where(x =>
                    x.Id ==
                    allocationId)
                .Select(x => new
                {
                    AllocationId =
                        x.Id,

                    x.CaosceExaminationId,

                    ExaminationName =
                        x.CaosceExamination
                            .Name,

                    ExaminationCode =
                        x.CaosceExamination
                            .Code,

                    ExaminationDate =
                        x.CaosceExamination
                            .ExaminationDate,

                    Venue =
                        x.CaosceExamination
                            .Venue,

                    Instructions =
                        x.CaosceExamination
                            .Instructions,

                    PassMarkPercentage =
                        x.CaosceExamination
                            .PassMarkPercentage,

                    x.CandidateId,

                    ExaminationNumber =
                        x.Candidate
                            .ExaminationNumber,

                    RegistrationNumber =
                        x.Candidate
                            .RegistrationNumber,

                    CandidateName =
                        x.Candidate.FirstName +
                        " " +
                        x.Candidate.LastName,

                    x.Status,

                    x.Score,

                    x.MaximumScore,

                    x.PercentageScore,

                    x.HasPassed,

                    x.IsResultPublished,

                    x.ResultPublishedAtUtc,

                    x.CompletedAtUtc,

                    TotalStations =
                        x.StationSessions.Count,

                    CompletedStations =
                        x.StationSessions.Count(s =>
                            s.Status ==
                            "Completed"),

                    CriticalFailure =
                        x.StationSessions
                            .SelectMany(s =>
                                s.ChecklistScores)
                            .Any(score =>
                                score
                                    .CriticalItemFailed),

                    Stations =
                        x.StationSessions
                            .OrderBy(s =>
                                s.CaosceStation
                                    .StationNumber)
                            .Select(s => new
                            {
                                StationSessionId =
                                    s.Id,

                                s.CaosceStationId,

                                StationNumber =
                                    s.CaosceStation
                                        .StationNumber,

                                StationCode =
                                    s.CaosceStation
                                        .StationCode,

                                StationName =
                                    s.CaosceStation
                                        .Name,

                                StationType =
                                    s.CaosceStation
                                        .StationType,

                                DurationMinutes =
                                    s.CaosceStation
                                        .DurationMinutes,

                                s.Status,

                                s.StartedAtUtc,

                                s.CompletedAtUtc,

                                s.Score,

                                s.MaximumScore,

                                s.PercentageScore,

                                s.HasPassed,

                                s.ExaminerUserId,

                                ExaminerName =
                                    s.ExaminerUser != null
                                        ? s.ExaminerUser
                                            .FullName
                                        : null,

                                s.ExaminerComments,

                                CriticalFailure =
                                    s.ChecklistScores
                                        .Any(score =>
                                            score
                                                .CriticalItemFailed)
                            })
                            .ToList(),

                    x.CreatedAtUtc,

                    x.UpdatedAtUtc
                })
                .SingleOrDefaultAsync(ct);

        if (result is null)
        {
            return NotFound(
                "CAOSCE result was not found.");
        }

        return Ok(result);
    }

    // =========================================================
    // ADMIN / STAFF - FULL RESULT DETAILS
    //
    // GET
    // /api/caosce-results/{allocationId}/details
    //
    // Includes:
    // - all six stations
    // - Question Station answers
    // - Procedure Station checklist scores
    // =========================================================

    [HttpGet(
        "{allocationId:guid}/details")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Examiner,Invigilator,Auditor")]
    public async Task<IActionResult> GetDetails(
        Guid allocationId,
        CancellationToken ct)
    {
        var allocation =
            await db.CaosceCandidateAllocations
                .AsNoTracking()
                .Where(x =>
                    x.Id ==
                    allocationId)
                .Select(x => new
                {
                    AllocationId =
                        x.Id,

                    x.CaosceExaminationId,

                    ExaminationName =
                        x.CaosceExamination
                            .Name,

                    ExaminationCode =
                        x.CaosceExamination
                            .Code,

                    ExaminationDate =
                        x.CaosceExamination
                            .ExaminationDate,

                    Venue =
                        x.CaosceExamination
                            .Venue,

                    PassMarkPercentage =
                        x.CaosceExamination
                            .PassMarkPercentage,

                    x.CandidateId,

                    ExaminationNumber =
                        x.Candidate
                            .ExaminationNumber,

                    RegistrationNumber =
                        x.Candidate
                            .RegistrationNumber,

                    CandidateName =
                        x.Candidate.FirstName +
                        " " +
                        x.Candidate.LastName,

                    x.Status,

                    x.Score,

                    x.MaximumScore,

                    x.PercentageScore,

                    x.HasPassed,

                    x.IsResultPublished,

                    x.ResultPublishedAtUtc,

                    x.CompletedAtUtc,

                    Stations =
                        x.StationSessions
                            .OrderBy(s =>
                                s.CaosceStation
                                    .StationNumber)
                            .Select(s => new
                            {
                                StationSessionId =
                                    s.Id,

                                s.CaosceStationId,

                                StationNumber =
                                    s.CaosceStation
                                        .StationNumber,

                                StationCode =
                                    s.CaosceStation
                                        .StationCode,

                                StationName =
                                    s.CaosceStation
                                        .Name,

                                StationType =
                                    s.CaosceStation
                                        .StationType,

                                DurationMinutes =
                                    s.CaosceStation
                                        .DurationMinutes,

                                s.Status,

                                s.StartedAtUtc,

                                s.CompletedAtUtc,

                                s.Score,

                                s.MaximumScore,

                                s.PercentageScore,

                                s.HasPassed,

                                s.ExaminerUserId,

                                ExaminerName =
                                    s.ExaminerUser != null
                                        ? s.ExaminerUser
                                            .FullName
                                        : null,

                                s.ExaminerComments,

                                CriticalFailure =
                                    s.ChecklistScores
                                        .Any(score =>
                                            score
                                                .CriticalItemFailed),

                                CaosceQuestionAnswers =
                                    s.QuestionAnswers
                                        .OrderBy(a =>
                                            a.CaosceQuestion
                                                .CreatedAtUtc)
                                        .Select(a => new
                                        {
                                            AnswerId =
                                                a.Id,

                                            a.CaosceQuestionId,

                                            a.CaosceQuestion
                                                .QuestionText,

                                            a.CaosceQuestion
                                                .MaximumMark,

                                            a.SelectedOptionId,

                                            SelectedOptionText =
                                                a.SelectedOption
                                                    .OptionText,

                                            a.IsCorrect,

                                            a.AwardedMark,

                                            a.AnsweredAtUtc,

                                            CorrectOptions =
                                                a.CaosceQuestion
                                                    .Options
                                                    .Where(o =>
                                                        o.IsCorrect)
                                                    .OrderBy(o =>
                                                        o.DisplayOrder)
                                                    .Select(o =>
                                                        new
                                                        {
                                                            o.Id,

                                                            o.OptionText
                                                        })
                                                    .ToList()
                                        })
                                        .ToList(),

                                ChecklistScores =
                                    s.ChecklistScores
                                        .OrderBy(score =>
                                            score
                                                .CaosceChecklistItem
                                                .DisplayOrder)
                                        .Select(score =>
                                            new
                                            {
                                                ScoreId =
                                                    score.Id,

                                                score
                                                    .CaosceChecklistItemId,

                                                DisplayOrder =
                                                    score
                                                        .CaosceChecklistItem
                                                        .DisplayOrder,

                                                Criterion =
                                                    score
                                                        .CaosceChecklistItem
                                                        .Criterion,

                                                Description =
                                                    score
                                                        .CaosceChecklistItem
                                                        .Description,

                                                MaximumMark =
                                                    score
                                                        .CaosceChecklistItem
                                                        .MaximumMark,

                                                IsCritical =
                                                    score
                                                        .CaosceChecklistItem
                                                        .IsCritical,

                                                score
                                                    .AwardedMark,

                                                score
                                                    .CriticalItemFailed,

                                                score
                                                    .Comment
                                            })
                                        .ToList()
                            })
                            .ToList(),

                    x.CreatedAtUtc,

                    x.UpdatedAtUtc
                })
                .SingleOrDefaultAsync(ct);

        if (allocation is null)
        {
            return NotFound(
                "CAOSCE result was not found.");
        }

        return Ok(allocation);
    }

    // =========================================================
    // PUBLISH RESULT
    //
    // PATCH
    // /api/caosce-results/{allocationId}/publish
    // =========================================================

    [HttpPatch(
        "{allocationId:guid}/publish")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Publish(
        Guid allocationId,
        CancellationToken ct)
    {
        var allocation =
            await db.CaosceCandidateAllocations
                .Include(x =>
                    x.CaosceExamination)
                .Include(x =>
                    x.Candidate)
                .Include(x =>
                    x.StationSessions)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        allocationId,
                    ct);

        if (allocation is null)
        {
            return NotFound(
                "CAOSCE result was not found.");
        }

        if (!string.Equals(
                allocation.Status,
                "Completed",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Only a completed CAOSCE result can be published.");
        }

        if (allocation
                .StationSessions
                .Count != 6)
        {
            return Conflict(
                "The CAOSCE result cannot be published because the candidate does not have all six station sessions.");
        }

        var incompleteStations =
            allocation
                .StationSessions
                .Where(x =>
                    !string.Equals(
                        x.Status,
                        "Completed",
                        StringComparison.OrdinalIgnoreCase))
                .ToList();

        if (incompleteStations.Count > 0)
        {
            return Conflict(
                "The CAOSCE result cannot be published until all six stations are completed.");
        }

        if (allocation.IsResultPublished)
        {
            return Conflict(
                "This CAOSCE result has already been published.");
        }

        var now =
            DateTime.UtcNow;

        allocation.IsResultPublished =
            true;

        allocation.ResultPublishedAtUtc =
            now;

        allocation.UpdatedAtUtc =
            now;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            AllocationId =
                allocation.Id,

            ExaminationName =
                allocation
                    .CaosceExamination
                    .Name,

            CandidateName =
                allocation
                    .Candidate
                    .FirstName +
                " " +
                allocation
                    .Candidate
                    .LastName,

            allocation.IsResultPublished,

            allocation.ResultPublishedAtUtc,

            Message =
                "CAOSCE result published successfully."
        });
    }

    // =========================================================
    // UNPUBLISH RESULT
    //
    // PATCH
    // /api/caosce-results/{allocationId}/unpublish
    // =========================================================

    [HttpPatch(
        "{allocationId:guid}/unpublish")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Unpublish(
        Guid allocationId,
        CancellationToken ct)
    {
        var allocation =
            await db.CaosceCandidateAllocations
                .Include(x =>
                    x.CaosceExamination)
                .Include(x =>
                    x.Candidate)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        allocationId,
                    ct);

        if (allocation is null)
        {
            return NotFound(
                "CAOSCE result was not found.");
        }

        if (!allocation
            .IsResultPublished)
        {
            return Conflict(
                "This CAOSCE result is not currently published.");
        }

        allocation.IsResultPublished =
            false;

        allocation.ResultPublishedAtUtc =
            null;

        allocation.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            AllocationId =
                allocation.Id,

            ExaminationName =
                allocation
                    .CaosceExamination
                    .Name,

            CandidateName =
                allocation
                    .Candidate
                    .FirstName +
                " " +
                allocation
                    .Candidate
                    .LastName,

            allocation.IsResultPublished,

            allocation.ResultPublishedAtUtc,

            Message =
                "CAOSCE result unpublished successfully."
        });
    }

    // =========================================================
    // CANDIDATE - GET MY PUBLISHED CAOSCE RESULTS
    //
    // GET /api/caosce-results/my
    // =========================================================

    [HttpGet("my")]
    [Authorize(Roles = "Candidate")]
    public async Task<IActionResult> GetMyResults(
        CancellationToken ct)
    {
        var candidateId =
            GetCurrentCandidateId();

        if (!candidateId.HasValue)
        {
            return Unauthorized(new
            {
                message =
                    "Candidate identity could not be determined."
            });
        }

        var results =
            await db.CaosceCandidateAllocations
                .AsNoTracking()
                .Where(x =>
                    x.CandidateId ==
                        candidateId.Value &&
                    x.Status ==
                        "Completed" &&
                    x.IsResultPublished)
                .OrderByDescending(x =>
                    x.ResultPublishedAtUtc)
                .Select(x => new
                {
                    AllocationId =
                        x.Id,

                    x.CaosceExaminationId,

                    ExaminationName =
                        x.CaosceExamination
                            .Name,

                    ExaminationCode =
                        x.CaosceExamination
                            .Code,

                    ExaminationDate =
                        x.CaosceExamination
                            .ExaminationDate,

                    Venue =
                        x.CaosceExamination
                            .Venue,

                    PassMarkPercentage =
                        x.CaosceExamination
                            .PassMarkPercentage,

                    ExaminationNumber =
                        x.Candidate
                            .ExaminationNumber,

                    CandidateName =
                        x.Candidate.FirstName +
                        " " +
                        x.Candidate.LastName,

                    x.Score,

                    x.MaximumScore,

                    x.PercentageScore,

                    x.HasPassed,

                    x.ResultPublishedAtUtc,

                    x.CompletedAtUtc
                })
                .ToListAsync(ct);

        return Ok(results);
    }

    // =========================================================
    // CANDIDATE - GET ONE PUBLISHED RESULT
    //
    // GET /api/caosce-results/my/{allocationId}
    // =========================================================

    [HttpGet(
        "my/{allocationId:guid}")]
    [Authorize(Roles = "Candidate")]
    public async Task<IActionResult> GetMyResult(
        Guid allocationId,
        CancellationToken ct)
    {
        var candidateId =
            GetCurrentCandidateId();

        if (!candidateId.HasValue)
        {
            return Unauthorized(new
            {
                message =
                    "Candidate identity could not be determined."
            });
        }

        var result =
            await db.CaosceCandidateAllocations
                .AsNoTracking()
                .Where(x =>
                    x.Id ==
                        allocationId &&
                    x.CandidateId ==
                        candidateId.Value &&
                    x.Status ==
                        "Completed" &&
                    x.IsResultPublished)
                .Select(x => new
                {
                    AllocationId =
                        x.Id,

                    ExaminationName =
                        x.CaosceExamination
                            .Name,

                    ExaminationCode =
                        x.CaosceExamination
                            .Code,

                    ExaminationDate =
                        x.CaosceExamination
                            .ExaminationDate,

                    Venue =
                        x.CaosceExamination
                            .Venue,

                    PassMarkPercentage =
                        x.CaosceExamination
                            .PassMarkPercentage,

                    ExaminationNumber =
                        x.Candidate
                            .ExaminationNumber,

                    RegistrationNumber =
                        x.Candidate
                            .RegistrationNumber,

                    CandidateName =
                        x.Candidate.FirstName +
                        " " +
                        x.Candidate.LastName,

                    x.Score,

                    x.MaximumScore,

                    x.PercentageScore,

                    x.HasPassed,

                    x.CompletedAtUtc,

                    x.ResultPublishedAtUtc
                })
                .SingleOrDefaultAsync(ct);

        if (result is null)
        {
            return NotFound(
                "Published CAOSCE result was not found.");
        }

        return Ok(result);
    }

    // =========================================================
    // CANDIDATE IDENTITY
    // =========================================================

    private Guid? GetCurrentCandidateId()
    {
        var value =
            User.FindFirstValue(
                "candidateId")
            ?? User.FindFirstValue(
                ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue(
                "sub");

        if (!Guid.TryParse(
                value,
                out var candidateId))
        {
            return null;
        }

        return candidateId;
    }
}
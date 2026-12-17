using System.Security.Claims;
using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/caosce-examiner-scoring")]
[Authorize(Roles =
    "Examiner,SuperAdministrator,CentreAdministrator")]
public sealed class CaosceExaminerScoringController(
    ExamGuruDbContext db) : ControllerBase
{
    // =========================================================
    // GET MY ASSIGNED PROCEDURE STATIONS
    //
    // GET /api/caosce-examiner-scoring/my-stations
    // =========================================================

    [HttpGet("my-stations")]
    public async Task<IActionResult> GetMyStations(
        CancellationToken ct)
    {
        var examinerId =
            GetCurrentUserId();

        if (!examinerId.HasValue)
        {
            return Unauthorized(new
            {
                message =
                    "Examiner identity could not be determined."
            });
        }

        var isAdministrator =
            User.IsInRole(
                "SuperAdministrator") ||
            User.IsInRole(
                "CentreAdministrator");

        var query =
            db.CaosceExaminerAssignments
                .AsNoTracking()
                .Where(x =>
                    x.IsActive &&
                    x.CaosceStation.IsActive &&
                    x.CaosceStation.StationType ==
                        "Procedure");

        if (!isAdministrator)
        {
            query =
                query.Where(x =>
                    x.ExaminerUserId ==
                    examinerId.Value);
        }

        var stations =
            await query
                .OrderBy(x =>
                    x.CaosceStation
                        .CaosceExamination
                        .Name)
                .ThenBy(x =>
                    x.CaosceStation
                        .StationNumber)
                .Select(x => new
                {
                    AssignmentId =
                        x.Id,

                    x.CaosceStationId,

                    ExaminationId =
                        x.CaosceStation
                            .CaosceExaminationId,

                    ExaminationName =
                        x.CaosceStation
                            .CaosceExamination
                            .Name,

                    ExaminationCode =
                        x.CaosceStation
                            .CaosceExamination
                            .Code,

                    ExaminationStatus =
                        x.CaosceStation
                            .CaosceExamination
                            .Status,

                    StationNumber =
                        x.CaosceStation
                            .StationNumber,

                    StationCode =
                        x.CaosceStation
                            .StationCode,

                    StationName =
                        x.CaosceStation
                            .Name,

                    StationType =
                        x.CaosceStation
                            .StationType,

                    DurationMinutes =
                        x.CaosceStation
                            .DurationMinutes,

                    MaximumScore =
                        x.CaosceStation
                            .MaximumScore,

                    CandidateInstructions =
                        x.CaosceStation
                            .CandidateInstructions,

                    ExaminerInstructions =
                        x.CaosceStation
                            .ExaminerInstructions,

                    WaitingCandidates =
                        x.CaosceStation
                            .StationSessions
                            .Count(s =>
                                s.Status ==
                                "Pending"),

                    InProgressCandidates =
                        x.CaosceStation
                            .StationSessions
                            .Count(s =>
                                s.Status ==
                                "InProgress"),

                    CompletedCandidates =
                        x.CaosceStation
                            .StationSessions
                            .Count(s =>
                                s.Status ==
                                "Completed")
                })
                .ToListAsync(ct);

        return Ok(stations);
    }

// =========================================================
// SEARCH MY PROCEDURE CANDIDATES
//
// GET
// /api/caosce-examiner-scoring/search-candidates?q={search}
//
// Search by:
// - Examination number
// - Registration number
// - Candidate first/middle/last/full name
//
// Examiner:
// Only candidates in Procedure stations assigned to them.
//
// Administrator:
// Can search all active Procedure stations.
// =========================================================

[HttpGet("search-candidates")]
public async Task<IActionResult> SearchCandidates(
    [FromQuery] string? q,
    CancellationToken ct)
{
    var examinerId =
        GetCurrentUserId();

    if (!examinerId.HasValue)
    {
        return Unauthorized(new
        {
            message =
                "Examiner identity could not be determined."
        });
    }

    var search =
        q?.Trim();

    if (string.IsNullOrWhiteSpace(search))
    {
        return Ok(Array.Empty<object>());
    }

    if (search.Length < 2)
    {
        return BadRequest(new
        {
            message =
                "Enter at least 2 characters to search."
        });
    }

    var isAdministrator =
        User.IsInRole("SuperAdministrator") ||
        User.IsInRole("CentreAdministrator");

    var query =
        db.CaosceStationSessions
            .AsNoTracking()
            .Where(x =>
                x.CaosceStation.IsActive &&
                x.CaosceStation.StationType ==
                    "Procedure");

    // -----------------------------------------------------
    // EXAMINER MAY ONLY SEE ASSIGNED STATIONS
    // -----------------------------------------------------

    if (!isAdministrator)
    {
        query =
            query.Where(x =>
                db.CaosceExaminerAssignments
                    .Any(a =>
                        a.CaosceStationId ==
                            x.CaosceStationId &&
                        a.ExaminerUserId ==
                            examinerId.Value &&
                        a.IsActive));
    }

    // -----------------------------------------------------
    // SEARCH
    // -----------------------------------------------------

    query =
        query.Where(x =>
            EF.Functions.Like(
                x.CaosceCandidateAllocation
                    .Candidate
                    .ExaminationNumber,
                $"%{search}%") ||

            (
                x.CaosceCandidateAllocation
                    .Candidate
                    .RegistrationNumber != null &&

                EF.Functions.Like(
                    x.CaosceCandidateAllocation
                        .Candidate
                        .RegistrationNumber!,
                    $"%{search}%")
            ) ||

            EF.Functions.Like(
                x.CaosceCandidateAllocation
                    .Candidate
                    .FirstName,
                $"%{search}%") ||

            EF.Functions.Like(
                x.CaosceCandidateAllocation
                    .Candidate
                    .LastName,
                $"%{search}%") ||

            (
                x.CaosceCandidateAllocation
                    .Candidate
                    .MiddleName != null &&

                EF.Functions.Like(
                    x.CaosceCandidateAllocation
                        .Candidate
                        .MiddleName!,
                    $"%{search}%")
            ) ||

            EF.Functions.Like(
                x.CaosceCandidateAllocation
                    .Candidate
                    .FirstName +
                " " +
                x.CaosceCandidateAllocation
                    .Candidate
                    .LastName,
                $"%{search}%")
        );

    // -----------------------------------------------------
    // RESULTS
    // -----------------------------------------------------

    var candidates =
        await query
            .OrderBy(x =>
                x.CaosceCandidateAllocation
                    .Candidate
                    .FirstName)
            .ThenBy(x =>
                x.CaosceCandidateAllocation
                    .Candidate
                    .LastName)
            .ThenBy(x =>
                x.CaosceStation
                    .StationNumber)
            .Select(x => new
            {
                SessionId =
                    x.Id,

                CandidateId =
                    x.CaosceCandidateAllocation
                        .CandidateId,

                ExaminationNumber =
                    x.CaosceCandidateAllocation
                        .Candidate
                        .ExaminationNumber,

                RegistrationNumber =
                    x.CaosceCandidateAllocation
                        .Candidate
                        .RegistrationNumber,

                CandidateName =
                    x.CaosceCandidateAllocation
                        .Candidate
                        .FirstName +
                    " " +
                    x.CaosceCandidateAllocation
                        .Candidate
                        .LastName,

                FirstName =
                    x.CaosceCandidateAllocation
                        .Candidate
                        .FirstName,

                MiddleName =
                    x.CaosceCandidateAllocation
                        .Candidate
                        .MiddleName,

                LastName =
                    x.CaosceCandidateAllocation
                        .Candidate
                        .LastName,

                x.CaosceStationId,

                StationNumber =
                    x.CaosceStation
                        .StationNumber,

                StationCode =
                    x.CaosceStation
                        .StationCode,

                StationName =
                    x.CaosceStation
                        .Name,

                ExaminationId =
                    x.CaosceStation
                        .CaosceExaminationId,

                ExaminationName =
                    x.CaosceStation
                        .CaosceExamination
                        .Name,

                ExaminationCode =
                    x.CaosceStation
                        .CaosceExamination
                        .Code,

                ExaminationStatus =
                    x.CaosceStation
                        .CaosceExamination
                        .Status,

                SessionStatus =
                    x.Status,

                x.StartedAtUtc,

                x.CompletedAtUtc,

                x.Score,

                x.MaximumScore,

                x.ExaminerUserId,

                ExaminerName =
                    x.ExaminerUser != null
                        ? x.ExaminerUser.FullName
                        : null
            })
            .Take(50)
            .ToListAsync(ct);

    return Ok(candidates);
}

    // =========================================================
    // GET CANDIDATES FOR ONE PROCEDURE STATION
    //
    // GET
    // /api/caosce-examiner-scoring/stations/{stationId}/candidates
    // =========================================================

    [HttpGet(
        "stations/{stationId:guid}/candidates")]
    public async Task<IActionResult> GetStationCandidates(
        Guid stationId,
        CancellationToken ct)
    {
        var accessResult =
            await ValidateStationAccess(
                stationId,
                ct);

        if (accessResult.Error is not null)
        {
            return accessResult.Error;
        }

        var candidates =
            await db.CaosceStationSessions
                .AsNoTracking()
                .Where(x =>
                    x.CaosceStationId ==
                    stationId)
                .OrderBy(x =>
                    x.CaosceCandidateAllocation
                        .Candidate
                        .FirstName)
                .ThenBy(x =>
                    x.CaosceCandidateAllocation
                        .Candidate
                        .LastName)
                .Select(x => new
                {
                    SessionId =
                        x.Id,

                    x.CaosceCandidateAllocationId,

                    CandidateId =
                        x.CaosceCandidateAllocation
                            .CandidateId,

                    ExaminationNumber =
                        x.CaosceCandidateAllocation
                            .Candidate
                            .ExaminationNumber,

                    RegistrationNumber =
                        x.CaosceCandidateAllocation
                            .Candidate
                            .RegistrationNumber,

                    CandidateName =
                        x.CaosceCandidateAllocation
                            .Candidate
                            .FirstName +
                        " " +
                        x.CaosceCandidateAllocation
                            .Candidate
                            .LastName,

                    x.Status,

                    x.StartedAtUtc,

                    x.CompletedAtUtc,

                    x.Score,

                    x.MaximumScore,

                    x.PercentageScore,

                    x.HasPassed,

                    x.ExaminerUserId,

                    ExaminerName =
                        x.ExaminerUser != null
                            ? x.ExaminerUser
                                .FullName
                            : null,

                    x.ExaminerComments
                })
                .ToListAsync(ct);

        return Ok(candidates);
    }

    // =========================================================
    // GET ONE PROCEDURE SESSION
    //
    // GET
    // /api/caosce-examiner-scoring/sessions/{sessionId}
    // =========================================================

    [HttpGet(
        "sessions/{sessionId:guid}")]
    public async Task<IActionResult> GetSession(
        Guid sessionId,
        CancellationToken ct)
    {
        var session =
            await db.CaosceStationSessions
                .AsNoTracking()
                .Where(x =>
                    x.Id ==
                    sessionId)
                .Select(x => new
                {
                    x.Id,

                    x.CaosceCandidateAllocationId,

                    x.CaosceStationId,

                    ExaminationId =
                        x.CaosceCandidateAllocation
                            .CaosceExaminationId,

                    ExaminationName =
                        x.CaosceCandidateAllocation
                            .CaosceExamination
                            .Name,

                    ExaminationCode =
                        x.CaosceCandidateAllocation
                            .CaosceExamination
                            .Code,

                    ExaminationStatus =
                        x.CaosceCandidateAllocation
                            .CaosceExamination
                            .Status,

                    CandidateId =
                        x.CaosceCandidateAllocation
                            .CandidateId,

                    ExaminationNumber =
                        x.CaosceCandidateAllocation
                            .Candidate
                            .ExaminationNumber,

                    RegistrationNumber =
                        x.CaosceCandidateAllocation
                            .Candidate
                            .RegistrationNumber,

                    CandidateName =
                        x.CaosceCandidateAllocation
                            .Candidate
                            .FirstName +
                        " " +
                        x.CaosceCandidateAllocation
                            .Candidate
                            .LastName,

                    StationNumber =
                        x.CaosceStation
                            .StationNumber,

                    StationCode =
                        x.CaosceStation
                            .StationCode,

                    StationName =
                        x.CaosceStation
                            .Name,

                    StationType =
                        x.CaosceStation
                            .StationType,

                    DurationMinutes =
                        x.CaosceStation
                            .DurationMinutes,

                    CandidateInstructions =
                        x.CaosceStation
                            .CandidateInstructions,

                    ExaminerInstructions =
                        x.CaosceStation
                            .ExaminerInstructions,

                    x.Status,

                    x.StartedAtUtc,

                    x.CompletedAtUtc,

                    x.Score,

                    x.MaximumScore,

                    x.PercentageScore,

                    x.HasPassed,

                    x.ExaminerUserId,

                    ExaminerName =
                        x.ExaminerUser != null
                            ? x.ExaminerUser
                                .FullName
                            : null,

                    x.ExaminerComments
                })
                .SingleOrDefaultAsync(ct);

        if (session is null)
        {
            return NotFound(
                "CAOSCE procedure station session was not found.");
        }

        var accessResult =
            await ValidateStationAccess(
                session.CaosceStationId,
                ct);

        if (accessResult.Error is not null)
        {
            return accessResult.Error;
        }

        return Ok(session);
    }

    // =========================================================
    // START / CLAIM PROCEDURE SESSION
    //
    // POST
    // /api/caosce-examiner-scoring/sessions/{sessionId}/start
    //
    // Once claimed:
    // ExaminerUserId is locked to the examiner.
    // =========================================================

    [HttpPost(
        "sessions/{sessionId:guid}/start")]
    public async Task<IActionResult> StartSession(
        Guid sessionId,
        CancellationToken ct)
    {
        var examinerId =
            GetCurrentUserId();

        if (!examinerId.HasValue)
        {
            return Unauthorized(new
            {
                message =
                    "Examiner identity could not be determined."
            });
        }

        var session =
            await db.CaosceStationSessions
                .Include(x =>
                    x.CaosceStation)
                    .ThenInclude(x =>
                        x.CaosceExamination)
                .Include(x =>
                    x.CaosceCandidateAllocation)
                    .ThenInclude(x =>
                        x.Candidate)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        sessionId,
                    ct);

        if (session is null)
        {
            return NotFound(
                "CAOSCE procedure station session was not found.");
        }

        var accessResult =
            await ValidateStationAccess(
                session.CaosceStationId,
                ct);

        if (accessResult.Error is not null)
        {
            return accessResult.Error;
        }

        if (!string.Equals(
                session.CaosceStation
                    .StationType,
                "Procedure",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Only Procedure station sessions can be scored by examiners.");
        }

        if (!string.Equals(
                session.CaosceStation
                    .CaosceExamination
                    .Status,
                "Active",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "The CAOSCE examination is not currently active.");
        }

        if (string.Equals(
                session.Status,
                "Completed",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "This Procedure station has already been completed.");
        }

        var isAdministrator =
            User.IsInRole(
                "SuperAdministrator") ||
            User.IsInRole(
                "CentreAdministrator");

        if (session.ExaminerUserId.HasValue &&
            session.ExaminerUserId.Value !=
            examinerId.Value &&
            !isAdministrator)
        {
            return Conflict(
                "This candidate Procedure station is already being handled by another examiner.");
        }

        // -----------------------------------------------------
        // RESUME SAME EXAMINER
        // -----------------------------------------------------

        if (string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            if (!session.ExaminerUserId.HasValue)
            {
                session.ExaminerUserId =
                    examinerId.Value;

                session.UpdatedAtUtc =
                    DateTime.UtcNow;

                await db.SaveChangesAsync(ct);
            }

            return Ok(
                CreateProcedureStartResponse(
                    session,
                    resumed: true));
        }

        if (!string.Equals(
                session.Status,
                "Pending",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                $"This station session cannot be started because its status is '{session.Status}'.");
        }

        var now =
            DateTime.UtcNow;

        session.ExaminerUserId =
            examinerId.Value;

        session.StartedAtUtc =
            now;

        session.Status =
            "InProgress";

        session.UpdatedAtUtc =
            now;

        if (string.Equals(
                session.CaosceCandidateAllocation
                    .Status,
                "Pending",
                StringComparison.OrdinalIgnoreCase))
        {
            session.CaosceCandidateAllocation
                .Status =
                "InProgress";

            session.CaosceCandidateAllocation
                .UpdatedAtUtc =
                now;
        }

        await db.SaveChangesAsync(ct);

        return Ok(
            CreateProcedureStartResponse(
                session,
                resumed: false));
    }

    // =========================================================
    // LOAD CHECKLIST
    //
    // GET
    // /api/caosce-examiner-scoring/sessions/{sessionId}/checklist
    // =========================================================

    [HttpGet(
        "sessions/{sessionId:guid}/checklist")]
    public async Task<IActionResult> GetChecklist(
        Guid sessionId,
        CancellationToken ct)
    {
        var examinerId =
            GetCurrentUserId();

        if (!examinerId.HasValue)
        {
            return Unauthorized(new
            {
                message =
                    "Examiner identity could not be determined."
            });
        }

        var session =
            await db.CaosceStationSessions
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        sessionId,
                    ct);

        if (session is null)
        {
            return NotFound(
                "CAOSCE procedure station session was not found.");
        }

        var accessResult =
            await ValidateStationAccess(
                session.CaosceStationId,
                ct);

        if (accessResult.Error is not null)
        {
            return accessResult.Error;
        }

        if (!string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "The Procedure station must be started before the checklist can be scored.");
        }

        var isAdministrator =
            User.IsInRole(
                "SuperAdministrator") ||
            User.IsInRole(
                "CentreAdministrator");

        if (session.ExaminerUserId.HasValue &&
            session.ExaminerUserId.Value !=
            examinerId.Value &&
            !isAdministrator)
        {
            return Forbid();
        }

        var savedScores =
            await db.CaosceChecklistScores
                .AsNoTracking()
                .Where(x =>
                    x.CaosceStationSessionId ==
                    sessionId)
                .ToDictionaryAsync(
                    x =>
                        x.CaosceChecklistItemId,
                    ct);

        var checklist =
            await db.CaosceChecklistItems
                .AsNoTracking()
                .Where(x =>
                    x.CaosceStationId ==
                        session.CaosceStationId &&
                    x.IsActive)
                .OrderBy(x =>
                    x.DisplayOrder)
                .Select(x => new
                {
                    x.Id,

                    x.DisplayOrder,

                    x.Criterion,

                    x.Description,

                    x.MaximumMark,

                    x.IsCritical
                })
                .ToListAsync(ct);

               var result =
            checklist
                .Select(item =>
                {
                    savedScores.TryGetValue(
                        item.Id,
                        out var score);

                    return new
                    {
                        item.Id,

                        item.DisplayOrder,

                        item.Criterion,

                        item.Description,

                        item.MaximumMark,

                        item.IsCritical,

                        HasSavedScore =
                            score is not null,

                        AwardedMark =
                            score?.AwardedMark,

                        CriticalItemFailed =
                            score?.CriticalItemFailed ??
                            false,

                        Comment =
                            score?.Comment
                    };
                })
                .ToList();

        return Ok(new
        {
            session.Id,

            session.CaosceStationId,

            ChecklistItems =
                result
        });
    }

    // =========================================================
    // SAVE / UPDATE CHECKLIST SCORE
    //
    // POST
    // /api/caosce-examiner-scoring/sessions/{sessionId}/scores
    // =========================================================

    // =========================================================
    // SAVE / UPDATE CHECKLIST SCORE
    //
    // POST
    // /api/caosce-examiner-scoring/sessions/{sessionId}/scores
    // =========================================================

    [HttpPost(
        "sessions/{sessionId:guid}/scores")]
    public async Task<IActionResult> SaveScore(
        Guid sessionId,
        SaveCaosceChecklistScoreRequest request,
        CancellationToken ct)
    {
        var examinerId =
            GetCurrentUserId();

        if (!examinerId.HasValue)
        {
            return Unauthorized(new
            {
                message =
                    "Examiner identity could not be determined."
            });
        }

        var session =
            await db.CaosceStationSessions
                .Include(x =>
                    x.CaosceStation)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        sessionId,
                    ct);

        if (session is null)
        {
            return NotFound(
                "CAOSCE procedure station session was not found.");
        }

        var accessResult =
            await ValidateStationAccess(
                session.CaosceStationId,
                ct);

        if (accessResult.Error is not null)
        {
            return accessResult.Error;
        }

        if (!string.Equals(
                session.CaosceStation
                    .StationType,
                "Procedure",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Checklist scoring is only available for Procedure stations.");
        }

        if (!string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Checklist scores can only be entered while the Procedure station is InProgress.");
        }

        var isAdministrator =
            User.IsInRole(
                "SuperAdministrator") ||
            User.IsInRole(
                "CentreAdministrator");

        if (!session.ExaminerUserId.HasValue)
        {
            session.ExaminerUserId =
                examinerId.Value;
        }
        else if (
            session.ExaminerUserId.Value !=
                examinerId.Value &&
            !isAdministrator)
        {
            return Conflict(
                "This Procedure station is being scored by another examiner.");
        }

        var checklistItem =
            await db.CaosceChecklistItems
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                            request.CaosceChecklistItemId &&
                        x.CaosceStationId ==
                            session.CaosceStationId &&
                        x.IsActive,
                    ct);

        if (checklistItem is null)
        {
            return BadRequest(
                "The selected checklist item does not belong to this Procedure station.");
        }

        if (request.AwardedMark < 0 ||
            request.AwardedMark >
            checklistItem.MaximumMark)
        {
            return BadRequest(
                $"Awarded mark must be between 0 and {checklistItem.MaximumMark}.");
        }

        if (request.CriticalItemFailed &&
            !checklistItem.IsCritical)
        {
            return BadRequest(
                "Critical failure can only be recorded against a checklist item marked as critical.");
        }

        var score =
            await db.CaosceChecklistScores
                .SingleOrDefaultAsync(
                    x =>
                        x.CaosceStationSessionId ==
                            sessionId &&
                        x.CaosceChecklistItemId ==
                            checklistItem.Id,
                    ct);

        if (score is null)
        {
            score =
                new CaosceChecklistScore
                {
                    CaosceStationSessionId =
                        sessionId,

                    CaosceChecklistItemId =
                        checklistItem.Id,

                    AwardedMark =
                        request.AwardedMark,

                    CriticalItemFailed =
                        request.CriticalItemFailed,

                    Comment =
                        CleanOptional(
                            request.Comment)
                };

            db.CaosceChecklistScores.Add(
                score);
        }
        else
        {
            score.AwardedMark =
                request.AwardedMark;

            score.CriticalItemFailed =
                request.CriticalItemFailed;

            score.Comment =
                CleanOptional(
                    request.Comment);

            score.UpdatedAtUtc =
                DateTime.UtcNow;
        }

        session.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            score.Id,

            score.CaosceStationSessionId,

            score.CaosceChecklistItemId,

            score.AwardedMark,

            score.CriticalItemFailed,

            score.Comment,

            Message =
                "CAOSCE checklist score saved successfully."
        });
    }

    // =========================================================
    // SUBMIT / COMPLETE PROCEDURE STATION
    //
    // POST
    // /api/caosce-examiner-scoring/sessions/{sessionId}/submit
    // =========================================================

    [HttpPost(
        "sessions/{sessionId:guid}/submit")]
    public async Task<IActionResult> SubmitSession(
        Guid sessionId,
        SubmitCaosceProcedureStationRequest request,
        CancellationToken ct)
    {
        var examinerId =
            GetCurrentUserId();

        if (!examinerId.HasValue)
        {
            return Unauthorized(new
            {
                message =
                    "Examiner identity could not be determined."
            });
        }

        var session =
            await db.CaosceStationSessions
                .Include(x =>
                    x.CaosceStation)
                .Include(x =>
                    x.CaosceCandidateAllocation)
                    .ThenInclude(x =>
                        x.CaosceExamination)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        sessionId,
                    ct);

        if (session is null)
        {
            return NotFound(
                "CAOSCE procedure station session was not found.");
        }

        var accessResult =
            await ValidateStationAccess(
                session.CaosceStationId,
                ct);

        if (accessResult.Error is not null)
        {
            return accessResult.Error;
        }

        if (!string.Equals(
                session.CaosceStation
                    .StationType,
                "Procedure",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Only Procedure stations can be submitted through examiner scoring.");
        }

        if (!string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                $"The Procedure station cannot be submitted because its status is '{session.Status}'.");
        }

        var isAdministrator =
            User.IsInRole(
                "SuperAdministrator") ||
            User.IsInRole(
                "CentreAdministrator");

        if (!session.ExaminerUserId.HasValue)
        {
            session.ExaminerUserId =
                examinerId.Value;
        }
        else if (
            session.ExaminerUserId.Value !=
                examinerId.Value &&
            !isAdministrator)
        {
            return Conflict(
                "This Procedure station is being scored by another examiner.");
        }

        var checklistItems =
            await db.CaosceChecklistItems
                .AsNoTracking()
                .Where(x =>
                    x.CaosceStationId ==
                        session.CaosceStationId &&
                    x.IsActive)
                .OrderBy(x =>
                    x.DisplayOrder)
                .ToListAsync(ct);

        if (checklistItems.Count == 0)
        {
            return Conflict(
                "This Procedure station does not contain any active checklist items.");
        }

        var scores =
            await db.CaosceChecklistScores
                .Where(x =>
                    x.CaosceStationSessionId ==
                    sessionId)
                .ToListAsync(ct);

        var scoredItemIds =
            scores
                .Select(x =>
                    x.CaosceChecklistItemId)
                .ToHashSet();

        var missingItems =
            checklistItems
                .Where(x =>
                    !scoredItemIds.Contains(
                        x.Id))
                .Select(x =>
                    x.Criterion)
                .ToArray();

        if (missingItems.Length > 0)
        {
            return Conflict(new
            {
                message =
                    "Every active checklist item must be scored before the Procedure station can be submitted.",

                missingChecklistItems =
                    missingItems
            });
        }

        var score =
            scores.Sum(x =>
                x.AwardedMark);

        var maximumScore =
            checklistItems.Sum(x =>
                x.MaximumMark);

        var percentageScore =
            maximumScore > 0
                ? Math.Round(
                    score /
                    maximumScore *
                    100,
                    2)
                : 0;

        var criticalFailure =
            scores.Any(x =>
                x.CriticalItemFailed);

        var passMark =
            session.CaosceCandidateAllocation
                .CaosceExamination
                .PassMarkPercentage;

        var hasPassed =
            percentageScore >=
                passMark &&
            !criticalFailure;

        var now =
            DateTime.UtcNow;

        session.Score =
            score;

        session.MaximumScore =
            maximumScore;

        session.PercentageScore =
            percentageScore;

        session.HasPassed =
            hasPassed;

        session.ExaminerComments =
            CleanOptional(
                request.ExaminerComments);

        session.CompletedAtUtc =
            now;

        session.Status =
            "Completed";

        session.UpdatedAtUtc =
            now;

        await db.SaveChangesAsync(ct);

        await RecalculateAllocation(
            session.CaosceCandidateAllocationId,
            ct);

        return Ok(new
        {
            session.Id,

            StationNumber =
                session.CaosceStation
                    .StationNumber,

            StationName =
                session.CaosceStation
                    .Name,

            session.Score,

            session.MaximumScore,

            session.PercentageScore,

            PassMarkPercentage =
                passMark,

            CriticalFailure =
                criticalFailure,

            session.HasPassed,

            session.ExaminerUserId,

            session.ExaminerComments,

            session.CompletedAtUtc,

            session.Status,

            Message =
                "CAOSCE Procedure station submitted successfully."
        });
    }

    // =========================================================
    // RECALCULATE OVERALL CAOSCE RESULT
    //
    // Overall rule currently:
    //
    // 1. All 6 stations must be completed.
    // 2. Overall percentage must meet CAOSCE pass mark.
    // 3. No procedure station may have a critical-item failure.
    //
    // =========================================================

    private Task RecalculateAllocation(Guid allocationId, CancellationToken ct) =>
        CaosceResultCalculation.Update(db, allocationId, ct);


    // =========================================================
    // VALIDATE EXAMINER ACCESS TO STATION
    // =========================================================

    private async Task<StationAccessResult>
        ValidateStationAccess(
            Guid stationId,
            CancellationToken ct)
    {
        var station =
            await db.CaosceStations
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        stationId,
                    ct);

        if (station is null)
        {
            return new StationAccessResult
            {
                Error =
                    NotFound(
                        "CAOSCE station was not found.")
            };
        }

        if (!string.Equals(
                station.StationType,
                "Procedure",
                StringComparison.OrdinalIgnoreCase))
        {
            return new StationAccessResult
            {
                Error =
                    Conflict(
                        "Examiner scoring is only available for Procedure stations.")
            };
        }

        if (User.IsInRole(
                "SuperAdministrator") ||
            User.IsInRole(
                "CentreAdministrator"))
        {
            return new StationAccessResult
            {
                Allowed =
                    true
            };
        }

        var examinerId =
            GetCurrentUserId();

        if (!examinerId.HasValue)
        {
            return new StationAccessResult
            {
                Error =
                    Unauthorized(new
                    {
                        message =
                            "Examiner identity could not be determined."
                    })
            };
        }

        var assigned =
            await db.CaosceExaminerAssignments
                .AsNoTracking()
                .AnyAsync(
                    x =>
                        x.CaosceStationId ==
                            stationId &&
                        x.ExaminerUserId ==
                            examinerId.Value &&
                        x.IsActive,
                    ct);

        if (!assigned)
        {
            return new StationAccessResult
            {
                Error =
                    Forbid()
            };
        }

        return new StationAccessResult
        {
            Allowed =
                true
        };
    }

    // =========================================================
    // START RESPONSE
    // =========================================================

    private static object
        CreateProcedureStartResponse(
            CaosceStationSession session,
            bool resumed)
    {
        return new
        {
            session.Id,

            session.CaosceCandidateAllocationId,

            session.CaosceStationId,

            ExaminationName =
                session.CaosceStation
                    .CaosceExamination
                    .Name,

            ExaminationCode =
                session.CaosceStation
                    .CaosceExamination
                    .Code,

            CandidateId =
                session.CaosceCandidateAllocation
                    .CandidateId,

            ExaminationNumber =
                session.CaosceCandidateAllocation
                    .Candidate
                    .ExaminationNumber,

            CandidateName =
                session.CaosceCandidateAllocation
                    .Candidate
                    .FirstName +
                " " +
                session.CaosceCandidateAllocation
                    .Candidate
                    .LastName,

            StationNumber =
                session.CaosceStation
                    .StationNumber,

            StationCode =
                session.CaosceStation
                    .StationCode,

            StationName =
                session.CaosceStation
                    .Name,

            ExaminerInstructions =
                session.CaosceStation
                    .ExaminerInstructions,

            DurationMinutes =
                session.CaosceStation
                    .DurationMinutes,

            session.StartedAtUtc,

            session.Status,

            session.ExaminerUserId,

            Resumed =
                resumed
        };
    }

    // =========================================================
    // CURRENT STAFF USER ID
    // =========================================================

    private Guid? GetCurrentUserId()
    {
        var value =
            User.FindFirstValue(
                ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue(
                "sub");

        if (!Guid.TryParse(
                value,
                out var userId))
        {
            return null;
        }

        return userId;
    }

    // =========================================================
    // HELPERS
    // =========================================================

    private static string? CleanOptional(
        string? value)
    {
        return string.IsNullOrWhiteSpace(
                value)
            ? null
            : value.Trim();
    }

    private sealed class StationAccessResult
    {
        public bool Allowed { get; set; }

        public IActionResult? Error { get; set; }
    }
}

// =============================================================
// REQUEST MODELS
// =============================================================

public sealed class SaveCaosceChecklistScoreRequest
{
    public Guid CaosceChecklistItemId { get; set; }

    public decimal AwardedMark { get; set; }

    public bool CriticalItemFailed { get; set; }

    public string? Comment { get; set; }
}

public sealed class SubmitCaosceProcedureStationRequest
{
    public string? ExaminerComments { get; set; }
}
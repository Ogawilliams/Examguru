using System.Security.Claims;
using ExamGuru.Domain.Entities;
using ExamGuru.Domain.Enums;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/caosce-candidates")]
[Authorize]
public sealed class CaosceCandidatesController(
    ExamGuruDbContext db) : ControllerBase
{
    // =========================================================
    // GET ALLOCATIONS FOR ONE CAOSCE EXAMINATION
    //
    // GET /api/caosce-candidates?examinationId={id}
    // =========================================================

    [HttpGet]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Examiner,Invigilator")]
    public async Task<IActionResult> GetAll(
        [FromQuery] Guid examinationId,
        CancellationToken ct)
    {
        var examinationExists =
            await db.CaosceExaminations
                .AsNoTracking()
                .AnyAsync(
                    x => x.Id == examinationId,
                    ct);

        if (!examinationExists)
        {
            return NotFound(
                "CAOSCE examination was not found.");
        }

        var allocations =
            await db.CaosceCandidateAllocations
                .AsNoTracking()
                .Where(x =>
                    x.CaosceExaminationId ==
                    examinationId)
                .OrderBy(x =>
                    x.Candidate.FirstName)
                .ThenBy(x =>
                    x.Candidate.LastName)
                .Select(x => new
                {
                    x.Id,

                    x.CaosceExaminationId,

                    ExaminationName =
                        x.CaosceExamination.Name,

                    ExaminationCode =
                        x.CaosceExamination.Code,

                    x.CandidateId,

                    ExaminationNumber =
                        x.Candidate.ExaminationNumber,

                    RegistrationNumber =
                        x.Candidate.RegistrationNumber,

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

                    PendingStations =
                        x.StationSessions.Count(s =>
                            s.Status == "Pending"),

                    InProgressStations =
                        x.StationSessions.Count(s =>
                            s.Status == "InProgress"),

                    CompletedStations =
                        x.StationSessions.Count(s =>
                            s.Status == "Completed"),

                    x.CreatedAtUtc,

                    x.UpdatedAtUtc
                })
                .ToListAsync(ct);

        return Ok(allocations);
    }

    // =========================================================
    // GET ONE CAOSCE CANDIDATE ALLOCATION
    // =========================================================

    [HttpGet("{id:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Examiner,Invigilator")]
    public async Task<IActionResult> GetById(
        Guid id,
        CancellationToken ct)
    {
        var allocation =
            await db.CaosceCandidateAllocations
                .AsNoTracking()
                .Where(x =>
                    x.Id == id)
                .Select(x => new
                {
                    x.Id,

                    x.CaosceExaminationId,

                    ExaminationName =
                        x.CaosceExamination.Name,

                    ExaminationCode =
                        x.CaosceExamination.Code,

                    ExaminationStatus =
                        x.CaosceExamination.Status,

                    x.CandidateId,

                    ExaminationNumber =
                        x.Candidate.ExaminationNumber,

                    RegistrationNumber =
                        x.Candidate.RegistrationNumber,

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

                    StationSessions =
                        x.StationSessions
                            .OrderBy(s =>
                                s.CaosceStation
                                    .StationNumber)
                            .Select(s => new
                            {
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

                                s.Score,

                                s.MaximumScore,

                                s.PercentageScore,

                                s.HasPassed,

                                s.StartedAtUtc,

                                s.CompletedAtUtc,

                                s.ExaminerUserId,

                                ExaminerName =
                                    s.ExaminerUser != null
                                        ? s.ExaminerUser.FullName
                                        : null,

                                s.ExaminerComments
                            })
                            .ToList(),

                    x.CreatedAtUtc,

                    x.UpdatedAtUtc
                })
                .SingleOrDefaultAsync(ct);

        if (allocation is null)
        {
            return NotFound(
                "CAOSCE candidate allocation was not found.");
        }

        return Ok(allocation);
    }

    // =========================================================
    // CANDIDATE - GET MY CAOSCE ALLOCATIONS
    //
    // GET /api/caosce-candidates/my
    // =========================================================

    [HttpGet("my")]
    [Authorize(Roles = "Candidate")]
    public async Task<IActionResult> GetMyAllocations(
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

        var allocations =
            await db.CaosceCandidateAllocations
                .AsNoTracking()
                .Where(x =>
                    x.CandidateId ==
                    candidateId.Value)
                .OrderByDescending(x =>
                    x.CreatedAtUtc)
                .Select(x => new
                {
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
                        x.CaosceExamination.Venue,

                    Instructions =
                        x.CaosceExamination
                            .Instructions,

                    ExaminationStatus =
                        x.CaosceExamination.Status,

                    x.Status,

                    x.Score,

                    x.MaximumScore,

                    x.PercentageScore,

                    x.HasPassed,

                    x.IsResultPublished,

                    x.CompletedAtUtc,

                    StationSessions =
                        x.StationSessions
                            .OrderBy(s =>
                                s.CaosceStation
                                    .StationNumber)
                            .Select(s => new
                            {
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

                                CandidateInstructions =
                                    s.CaosceStation
                                        .CandidateInstructions,

                                s.Status,

                                s.StartedAtUtc,

                                s.CompletedAtUtc
                            })
                            .ToList()
                })
                .ToListAsync(ct);

        return Ok(allocations);
    }

    // =========================================================
    // ALLOCATE ONE CANDIDATE
    // =========================================================

    [HttpPost]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Allocate(
        CreateCaosceCandidateAllocationRequest request,
        CancellationToken ct)
    {
        var examination =
            await db.CaosceExaminations
                .Include(x =>
                    x.Stations)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        request.CaosceExaminationId,
                    ct);

        if (examination is null)
        {
            return NotFound(
                "CAOSCE examination was not found.");
        }

        if (!string.Equals(
                examination.Status,
                "Active",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Candidates can only be allocated to an Active CAOSCE examination.");
        }

        var activeStations =
            examination.Stations
                .Where(x =>
                    x.IsActive)
                .OrderBy(x =>
                    x.StationNumber)
                .ToList();

        if (activeStations.Count != 6)
        {
            return Conflict(
                "The CAOSCE examination must contain exactly six active stations before candidates can be allocated.");
        }

        var questionStationCount =
            activeStations.Count(x =>
                string.Equals(
                    x.StationType,
                    "Question",
                    StringComparison.OrdinalIgnoreCase));

        var procedureStationCount =
            activeStations.Count(x =>
                string.Equals(
                    x.StationType,
                    "Procedure",
                    StringComparison.OrdinalIgnoreCase));

        if (questionStationCount != 3 ||
            procedureStationCount != 3)
        {
            return Conflict(
                "The CAOSCE examination must contain exactly three Question stations and three Procedure stations.");
        }

        var candidate =
            await db.Candidates
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        request.CandidateId,
                    ct);

        if (candidate is null)
        {
            return NotFound(
                "Candidate was not found.");
        }

        if (!string.Equals(
                candidate.Status,
                "Active",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Only an active candidate can be allocated to CAOSCE.");
        }

        if (candidate.EligibilityStatus !=
            CandidateEligibilityStatus.Eligible)
        {
            return Conflict(
                "Only an eligible candidate can be allocated to CAOSCE.");
        }

        if (candidate.ProgrammeId !=
            examination.ProgrammeId)
        {
            return Conflict(
                "The candidate does not belong to the programme configured for this CAOSCE examination.");
        }

        if (candidate.ExaminationPeriodId !=
            examination.ExaminationPeriodId)
        {
            return Conflict(
                "The candidate does not belong to the examination period configured for this CAOSCE examination.");
        }

        var allocationExists =
            await db.CaosceCandidateAllocations
                .AnyAsync(
                    x =>
                        x.CaosceExaminationId ==
                            examination.Id &&
                        x.CandidateId ==
                            candidate.Id,
                    ct);

        if (allocationExists)
        {
            return Conflict(
                "The candidate has already been allocated to this CAOSCE examination.");
        }

        await using var transaction =
            await db.Database
                .BeginTransactionAsync(ct);

        try
        {
            var allocation =
                new CaosceCandidateAllocation
                {
                    CaosceExaminationId =
                        examination.Id,

                    CandidateId =
                        candidate.Id,

                    Status =
                        "Pending",

                    Score =
                        0,

                    MaximumScore =
                        activeStations.Sum(x =>
                            x.MaximumScore),

                    PercentageScore =
                        0,

                    HasPassed =
                        false,

                    IsResultPublished =
                        false
                };

            db.CaosceCandidateAllocations.Add(
                allocation);

            await db.SaveChangesAsync(ct);

            var stationSessions =
                activeStations
                    .Select(station =>
                        new CaosceStationSession
                        {
                            CaosceCandidateAllocationId =
                                allocation.Id,

                            CaosceStationId =
                                station.Id,

                            Status =
                                "Pending",

                            Score =
                                0,

                            MaximumScore =
                                station.MaximumScore,

                            PercentageScore =
                                0,

                            HasPassed =
                                false
                        })
                    .ToList();

            db.CaosceStationSessions.AddRange(
                stationSessions);

            await db.SaveChangesAsync(ct);

            await transaction.CommitAsync(ct);

            return CreatedAtAction(
                nameof(GetById),
                new
                {
                    id =
                        allocation.Id
                },
                new
                {
                    allocation.Id,

                    allocation.CaosceExaminationId,

                    ExaminationName =
                        examination.Name,

                    ExaminationCode =
                        examination.Code,

                    allocation.CandidateId,

                    candidate.ExaminationNumber,

                    candidate.RegistrationNumber,

                    CandidateName =
                        candidate.FirstName +
                        " " +
                        candidate.LastName,

                    allocation.Status,

                    allocation.MaximumScore,

                    StationCount =
                        stationSessions.Count,

                    Message =
                        "Candidate allocated to CAOSCE successfully."
                });
        }
        catch
        {
            await transaction.RollbackAsync(ct);

            throw;
        }
    }

    // =========================================================
    // REMOVE CANDIDATE ALLOCATION
    // =========================================================

    [HttpDelete("{id:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> RemoveAllocation(
        Guid id,
        CancellationToken ct)
    {
        var allocation =
            await db.CaosceCandidateAllocations
                .Include(x =>
                    x.StationSessions)
                .Include(x =>
                    x.CaosceExamination)
                .Include(x =>
                    x.Candidate)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        id,
                    ct);

        if (allocation is null)
        {
            return NotFound(
                "CAOSCE candidate allocation was not found.");
        }

        var hasStarted =
            allocation.StationSessions.Any(
                x =>
                    !string.Equals(
                        x.Status,
                        "Pending",
                        StringComparison.OrdinalIgnoreCase));

        if (hasStarted)
        {
            return Conflict(
                "The candidate allocation cannot be removed because one or more CAOSCE stations have already started.");
        }

        db.CaosceCandidateAllocations.Remove(
            allocation);

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            allocation.Id,

            CandidateName =
                allocation.Candidate.FirstName +
                " " +
                allocation.Candidate.LastName,

            ExaminationName =
                allocation.CaosceExamination.Name,

            Message =
                "CAOSCE candidate allocation removed successfully."
        });
    }

    // =========================================================
    // ADMIN: RESET ONE CAOSCE CANDIDATE
    //
    // Resets all six station sessions for the selected candidate.
    // Research Project score is intentionally preserved.
    // =========================================================

    [HttpPost("{allocationId:guid}/reset")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> ResetCandidate(
        Guid allocationId,
        ResetCaosceCandidateAttemptRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(
                request.Reason))
        {
            return BadRequest(
                "A reason is required when resetting a CAOSCE candidate.");
        }

        var allocation =
            await db.CaosceCandidateAllocations
                .Include(x => x.CaosceExamination)
                .Include(x => x.Candidate)
                .Include(x => x.StationSessions)
                .SingleOrDefaultAsync(
                    x => x.Id == allocationId,
                    ct);

        if (allocation is null)
        {
            return NotFound(
                "CAOSCE candidate allocation was not found.");
        }

        if (!string.Equals(
                allocation.CaosceExamination.Status,
                "Active",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "A CAOSCE candidate can only be reset while the examination is Active.");
        }

        var stationSessionIds =
            allocation.StationSessions
                .Select(x => x.Id)
                .ToArray();

        // SaveChanges commits all deletes and updates in one retry-compatible transaction.
        {
            if (stationSessionIds.Length > 0)
            {
                var questionAnswers =
                    await db.CaosceQuestionAnswers
                        .Where(x =>
                            stationSessionIds.Contains(
                                x.CaosceStationSessionId))
                        .ToListAsync(ct);

                if (questionAnswers.Count > 0)
                {
                    db.CaosceQuestionAnswers.RemoveRange(
                        questionAnswers);
                }

                var checklistScores =
                    await db.CaosceChecklistScores
                        .Where(x =>
                            stationSessionIds.Contains(
                                x.CaosceStationSessionId))
                        .ToListAsync(ct);

                if (checklistScores.Count > 0)
                {
                    db.CaosceChecklistScores.RemoveRange(
                        checklistScores);
                }
            }

            var now =
                DateTime.UtcNow;

            foreach (var session in
                allocation.StationSessions)
            {
                session.Status =
                    "Pending";

                session.Score =
                    0;

                session.PercentageScore =
                    0;

                session.HasPassed =
                    false;

                session.StartedAtUtc =
                    null;

                session.CompletedAtUtc =
                    null;

                session.ExaminerUserId =
                    null;

                session.ExaminerComments =
                    null;

                session.UpdatedAtUtc =
                    now;
            }

            var researchProjectScore =
                await db.CaosceResearchProjectScores
                    .AsNoTracking()
                    .Where(x =>
                        x.CaosceExaminationId ==
                            allocation.CaosceExaminationId &&
                        x.CandidateId ==
                            allocation.CandidateId &&
                        x.Status == "Submitted")
                    .Select(x => (decimal?)x.Score)
                    .SingleOrDefaultAsync(ct) ?? 0;

            allocation.Status =
                "Pending";

            allocation.Score =
                researchProjectScore;

            allocation.MaximumScore =
                allocation.StationSessions.Sum(
                    x => x.MaximumScore) +
                allocation.CaosceExamination
                    .ResearchProjectMaximumScore;

            allocation.PercentageScore =
                0;

            allocation.HasPassed =
                false;

            allocation.CompletedAtUtc =
                null;

            allocation.IsResultPublished =
                false;

            allocation.ResultPublishedAtUtc =
                null;

            allocation.UpdatedAtUtc =
                now;

            await db.SaveChangesAsync(ct);



            return Ok(new
            {
                AllocationId =
                    allocation.Id,

                allocation.CandidateId,

                CandidateName =
                    allocation.Candidate.FirstName +
                    " " +
                    allocation.Candidate.LastName,

                ExaminationName =
                    allocation.CaosceExamination.Name,

                allocation.Status,

                ResetStations =
                    allocation.StationSessions.Count,

                ResearchProjectPreserved =
                    true,

                Reason =
                    request.Reason.Trim(),

                Message =
                    "The candidate CAOSCE was reset successfully. All six stations are ready to be attempted again; the Research Project score was preserved."
            });
        }
    }

    // =========================================================
    // ADMIN: RESET ALL CANDIDATES FOR ONE CAOSCE EXAMINATION
    //
    // Resets every allocated candidate back to six Pending
    // station sessions. Research Project scores are preserved.
    // =========================================================

    [HttpPost("reset-examination/{examinationId:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> ResetExaminationCandidates(
        Guid examinationId,
        ResetCaosceCandidateAttemptRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(
                request.Reason))
        {
            return BadRequest(
                "A reason is required when resetting CAOSCE candidates.");
        }

        var examination =
            await db.CaosceExaminations
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x => x.Id == examinationId,
                    ct);

        if (examination is null)
        {
            return NotFound(
                "CAOSCE examination was not found.");
        }

        if (!string.Equals(
                examination.Status,
                "Active",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "CAOSCE candidates can only be reset while the examination is Active.");
        }

        var allocations =
            await db.CaosceCandidateAllocations
                .Include(x => x.StationSessions)
                .Where(x =>
                    x.CaosceExaminationId ==
                        examinationId)
                .ToListAsync(ct);

        if (allocations.Count == 0)
        {
            return NotFound(
                "No candidate allocations were found for this CAOSCE examination.");
        }

        var allocationCandidateIds =
            allocations
                .Select(x => x.CandidateId)
                .ToArray();

        var stationSessionIds =
            allocations
                .SelectMany(x => x.StationSessions)
                .Select(x => x.Id)
                .ToArray();

        // SaveChanges commits all deletes and updates in one retry-compatible transaction.
        {
            if (stationSessionIds.Length > 0)
            {
                var questionAnswers =
                    await db.CaosceQuestionAnswers
                        .Where(x =>
                            stationSessionIds.Contains(
                                x.CaosceStationSessionId))
                        .ToListAsync(ct);

                if (questionAnswers.Count > 0)
                {
                    db.CaosceQuestionAnswers.RemoveRange(
                        questionAnswers);
                }

                var checklistScores =
                    await db.CaosceChecklistScores
                        .Where(x =>
                            stationSessionIds.Contains(
                                x.CaosceStationSessionId))
                        .ToListAsync(ct);

                if (checklistScores.Count > 0)
                {
                    db.CaosceChecklistScores.RemoveRange(
                        checklistScores);
                }
            }

            var researchProjectScores =
                await db.CaosceResearchProjectScores
                    .AsNoTracking()
                    .Where(x =>
                        x.CaosceExaminationId ==
                            examinationId &&
                        allocationCandidateIds.Contains(
                            x.CandidateId) &&
                        x.Status == "Submitted")
                    .Select(x => new
                    {
                        x.CandidateId,
                        x.Score
                    })
                    .ToDictionaryAsync(
                        x => x.CandidateId,
                        x => x.Score,
                        ct);

            var now =
                DateTime.UtcNow;

            foreach (var allocation in
                allocations)
            {
                foreach (var session in
                    allocation.StationSessions)
                {
                    session.Status =
                        "Pending";

                    session.Score =
                        0;

                    session.PercentageScore =
                        0;

                    session.HasPassed =
                        false;

                    session.StartedAtUtc =
                        null;

                    session.CompletedAtUtc =
                        null;

                    session.ExaminerUserId =
                        null;

                    session.ExaminerComments =
                        null;

                    session.UpdatedAtUtc =
                        now;
                }

                allocation.Status =
                    "Pending";

                allocation.Score =
                    researchProjectScores.TryGetValue(
                        allocation.CandidateId,
                        out var projectScore)
                        ? projectScore
                        : 0;

                allocation.MaximumScore =
                    allocation.StationSessions.Sum(
                        x => x.MaximumScore) +
                    examination.ResearchProjectMaximumScore;

                allocation.PercentageScore =
                    0;

                allocation.HasPassed =
                    false;

                allocation.CompletedAtUtc =
                    null;

                allocation.IsResultPublished =
                    false;

                allocation.ResultPublishedAtUtc =
                    null;

                allocation.UpdatedAtUtc =
                    now;
            }

            await db.SaveChangesAsync(ct);



            return Ok(new
            {
                ExaminationId =
                    examinationId,

                ResetCandidates =
                    allocations.Count,

                ResearchProjectsPreserved =
                    true,

                Reason =
                    request.Reason.Trim(),

                Message =
                    $"{allocations.Count} CAOSCE candidate(s) were reset successfully. Research Project scores were preserved."
            });
        }
    }

    // =========================================================
    // GET ELIGIBLE / AVAILABLE CANDIDATES
    // =========================================================

    [HttpGet("available/{examinationId:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> GetAvailableCandidates(
        Guid examinationId,
        CancellationToken ct)
    {
        var examination =
            await db.CaosceExaminations
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        examinationId,
                    ct);

        if (examination is null)
        {
            return NotFound(
                "CAOSCE examination was not found.");
        }

        var allocatedCandidateIds =
            db.CaosceCandidateAllocations
                .AsNoTracking()
                .Where(x =>
                    x.CaosceExaminationId ==
                    examinationId)
                .Select(x =>
                    x.CandidateId);

        var candidates =
            await db.Candidates
                .AsNoTracking()
                .Where(x =>
                    x.Status == "Active" &&

                    x.EligibilityStatus ==
                        CandidateEligibilityStatus
                            .Eligible &&

                    x.ProgrammeId ==
                        examination.ProgrammeId &&

                    x.ExaminationPeriodId ==
                        examination
                            .ExaminationPeriodId &&

                    !allocatedCandidateIds
                        .Contains(
                            x.Id))
                .OrderBy(x =>
                    x.FirstName)
                .ThenBy(x =>
                    x.LastName)
                .Select(x => new
                {
                    x.Id,

                    x.ExaminationNumber,

                    x.RegistrationNumber,

                    x.FirstName,

                    x.MiddleName,

                    x.LastName,

                    CandidateName =
                        x.FirstName +
                        " " +
                        x.LastName,

                    x.EligibilityStatus,

                    x.Status
                })
                .ToListAsync(ct);

        return Ok(candidates);
    }

    // =========================================================
    // CANDIDATE - START / RESUME QUESTION STATION
    //
    // POST
    // /api/caosce-candidates/stations/{sessionId}/start
    // =========================================================

    [HttpPost(
        "stations/{sessionId:guid}/start")]
    [Authorize(Roles = "Candidate")]
    public async Task<IActionResult> StartQuestionStation(
        Guid sessionId,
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
                            sessionId &&
                        x.CaosceCandidateAllocation
                            .CandidateId ==
                            candidateId.Value,
                    ct);

        if (session is null)
        {
            return NotFound(
                "CAOSCE station session was not found.");
        }

        if (!string.Equals(
                session.CaosceStation
                    .StationType,
                "Question",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Candidates can only start Question stations through this endpoint.");
        }

        if (!session.CaosceStation.IsActive)
        {
            return Conflict(
                "This CAOSCE station is inactive.");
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

        if (session
            .CaosceCandidateAllocation
            .Candidate
            .MustChangePassword)
        {
            return Conflict(new
            {
                message =
                    "You must change your initial password before starting CAOSCE.",

                passwordChangeRequired =
                    true
            });
        }

        if (string.Equals(
                session.Status,
                "Completed",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "This Question station has already been completed.");
        }

        if (string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            return Ok(new
            {
                session.Id,

                session.CaosceStationId,

                StationNumber =
                    session.CaosceStation
                        .StationNumber,

                StationCode =
                    session.CaosceStation
                        .StationCode,

                StationName =
                    session.CaosceStation
                        .Name,

                DurationMinutes =
                    session.CaosceStation
                        .DurationMinutes,

                CandidateInstructions =
                    session.CaosceStation
                        .CandidateInstructions,

                session.StartedAtUtc,

                session.Status,

                Resumed =
                    true
            });
        }

        if (!string.Equals(
                session.Status,
                "Pending",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                $"This station cannot be started because its status is '{session.Status}'.");
        }

        var questionCount =
            await db.CaosceStationQuestions
                .AsNoTracking()
                .CountAsync(
                    x =>
                        x.CaosceStationId ==
                        session.CaosceStationId,
                    ct);

        if (questionCount == 0)
        {
            return Conflict(
                "This Question station has no questions assigned.");
        }

        var now =
            DateTime.UtcNow;

        session.StartedAtUtc =
            now;

        session.Status =
            "InProgress";

        session.UpdatedAtUtc =
            now;

        if (string.Equals(
                session
                    .CaosceCandidateAllocation
                    .Status,
                "Pending",
                StringComparison.OrdinalIgnoreCase))
        {
            session
                .CaosceCandidateAllocation
                .Status =
                "InProgress";

            session
                .CaosceCandidateAllocation
                .UpdatedAtUtc =
                now;
        }

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            session.Id,

            session.CaosceStationId,

            StationNumber =
                session.CaosceStation
                    .StationNumber,

            StationCode =
                session.CaosceStation
                    .StationCode,

            StationName =
                session.CaosceStation
                    .Name,

            DurationMinutes =
                session.CaosceStation
                    .DurationMinutes,

            CandidateInstructions =
                session.CaosceStation
                    .CandidateInstructions,

            session.StartedAtUtc,

            session.Status,

            Resumed =
                false
        });
    }

    // =========================================================
    // CANDIDATE - GET QUESTION STATION QUESTIONS
    //
    // GET
    // /api/caosce-candidates/stations/{sessionId}/questions
    // =========================================================

    [HttpGet(
        "stations/{sessionId:guid}/questions")]
    [Authorize(Roles = "Candidate")]
    public async Task<IActionResult> GetQuestionStationQuestions(
        Guid sessionId,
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

        var session =
            await db.CaosceStationSessions
                .AsNoTracking()
                .Where(x =>
                    x.Id ==
                        sessionId &&
                    x.CaosceCandidateAllocation
                        .CandidateId ==
                        candidateId.Value)
                .Select(x => new
                {
                    x.Id,

                    x.CaosceStationId,

                    StationType =
                        x.CaosceStation
                            .StationType,

                    StationNumber =
                        x.CaosceStation
                            .StationNumber,

                    StationCode =
                        x.CaosceStation
                            .StationCode,

                    StationName =
                        x.CaosceStation
                            .Name,

                    CandidateInstructions =
                        x.CaosceStation
                            .CandidateInstructions,

                    x.Status
                })
                .SingleOrDefaultAsync(ct);

        if (session is null)
        {
            return NotFound(
                "CAOSCE station session was not found.");
        }

        if (!string.Equals(
                session.StationType,
                "Question",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Questions are only available for Question stations.");
        }

        if (!string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "The Question station must be started before questions can be loaded.");
        }

        var savedAnswers =
            await db.CaosceQuestionAnswers
                .AsNoTracking()
                .Where(x =>
                    x.CaosceStationSessionId ==
                    sessionId)
                .Select(x => new
                {
                    x.CaosceQuestionId,

                    x.SelectedOptionId
                })
                .ToDictionaryAsync(
                    x =>
                        x.CaosceQuestionId,
                    x =>
                        x.SelectedOptionId,
                    ct);

        var questions =
            await db.CaosceStationQuestions
                .AsNoTracking()
                .Where(x =>
                    x.CaosceStationId ==
                        session.CaosceStationId &&
                    x.CaosceQuestion.IsActive &&
                    x.CaosceQuestion.Status ==
                        "Approved")
                .OrderBy(x =>
                    x.DisplayOrder)
                .Select(x => new
                {
                    x.DisplayOrder,

                    CaosceQuestionId =
                        x.CaosceQuestionId,

                    x.CaosceQuestion
                        .QuestionText,

                    x.CaosceQuestion
                        .QuestionType,

                    x.CaosceQuestion
                        .MaximumMark,

                    Options =
                        x.CaosceQuestion.Options
                            .OrderBy(o =>
                                o.DisplayOrder)
                            .Select(o => new
                            {
                                o.Id,

                                o.OptionText,

                                o.DisplayOrder
                            })
                            .ToList()
                })
                .ToListAsync(ct);

        if (questions.Count == 0)
        {
            return Conflict(
                "No approved questions are available for this Question station.");
        }

        var result =
            questions
                .Select(question => new
                {
                    question.DisplayOrder,

                    question.CaosceQuestionId,

                    question.QuestionText,

                    question.QuestionType,

                    question.MaximumMark,

                    SelectedOptionId =
                        savedAnswers.TryGetValue(
                            question.CaosceQuestionId,
                            out var selectedOptionId)
                            ? selectedOptionId
                            : (Guid?)null,

                    question.Options
                })
                .ToList();

        return Ok(new
        {
            session.Id,

            session.CaosceStationId,

            session.StationNumber,

            session.StationCode,

            session.StationName,

            session.CandidateInstructions,

            Questions =
                result
        });
    }

    // =========================================================
    // CANDIDATE - SAVE / UPDATE QUESTION ANSWER
    //
    // POST
    // /api/caosce-candidates/stations/{sessionId}/answers
    // =========================================================

    [HttpPost(
        "stations/{sessionId:guid}/answers")]
    [Authorize(Roles = "Candidate")]
    public async Task<IActionResult> SaveQuestionAnswer(
    Guid sessionId,
    SaveCandidateCaosceQuestionAnswerRequest request,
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

        var session =
            await db.CaosceStationSessions
                .Include(x =>
                    x.CaosceStation)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                            sessionId &&
                        x.CaosceCandidateAllocation
                            .CandidateId ==
                            candidateId.Value,
                    ct);

        if (session is null)
        {
            return NotFound(
                "CAOSCE station session was not found.");
        }

        if (!string.Equals(
                session.CaosceStation
                    .StationType,
                "Question",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Answers can only be submitted for Question stations.");
        }

        if (!string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Answers can only be saved while the Question station is InProgress.");
        }

        var stationQuestion =
            await db.CaosceStationQuestions
                .AsNoTracking()
                .Where(x =>
                    x.CaosceStationId ==
                        session.CaosceStationId &&
                    x.CaosceQuestionId ==
                        request.CaosceQuestionId)
                .Select(x => new
                {
                    x.CaosceQuestionId,

                    x.CaosceQuestion
                        .QuestionType,

                    x.CaosceQuestion
                        .MaximumMark,

                    x.CaosceQuestion
                        .IsActive,

                    x.CaosceQuestion
                        .Status
                })
                .SingleOrDefaultAsync(ct);

        if (stationQuestion is null)
        {
            return BadRequest(
                "The selected question does not belong to this CAOSCE Question station.");
        }

        if (!stationQuestion.IsActive ||
            !string.Equals(
                stationQuestion.Status,
                "Approved",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "The selected question is not currently available.");
        }

        // -----------------------------------------------------
        // For now CAOSCE Question Stations use SingleChoice.
        // MultipleResponse is intentionally not being used yet.
        // -----------------------------------------------------

        if (!string.Equals(
                stationQuestion.QuestionType,
                "SingleChoice",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Only Single Choice questions are currently supported in CAOSCE Question stations.");
        }

        var selectedOption =
            await db.CaosceQuestionOptions
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                            request.SelectedOptionId &&
                        x.CaosceQuestionId ==
                            request.CaosceQuestionId,
                    ct);

        if (selectedOption is null)
        {
            return BadRequest(
                "The selected option does not belong to this question.");
        }

        var answer =
            await db.CaosceQuestionAnswers
                .SingleOrDefaultAsync(
                    x =>
                        x.CaosceStationSessionId ==
                            sessionId &&
                        x.CaosceQuestionId ==
                            request.CaosceQuestionId,
                    ct);

        var now =
            DateTime.UtcNow;

        if (answer is null)
        {
            answer =
                new CaosceQuestionAnswer
                {
                    CaosceStationSessionId =
                        sessionId,

                    CaosceQuestionId =
                        request.CaosceQuestionId,

                    SelectedOptionId =
                        request.SelectedOptionId,

                    IsCorrect =
                        selectedOption
                            .IsCorrect,

                    AwardedMark =
                        selectedOption.IsCorrect
                            ? stationQuestion
                                .MaximumMark
                            : 0,

                    AnsweredAtUtc =
                        now
                };

            db.CaosceQuestionAnswers.Add(
                answer);
        }
        else
        {
            answer.SelectedOptionId =
                request.SelectedOptionId;

            answer.IsCorrect =
                selectedOption
                    .IsCorrect;

            answer.AwardedMark =
                selectedOption.IsCorrect
                    ? stationQuestion
                        .MaximumMark
                    : 0;

            answer.AnsweredAtUtc =
                now;

            answer.UpdatedAtUtc =
                now;
        }

        session.UpdatedAtUtc =
            now;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            answer.Id,

            answer.CaosceStationSessionId,

            answer.CaosceQuestionId,

            answer.SelectedOptionId,

            answer.AnsweredAtUtc,

            Message =
                "CAOSCE answer saved successfully."
        });
    }

    // =========================================================
    // CANDIDATE - SUBMIT QUESTION STATION
    //
    // POST
    // /api/caosce-candidates/stations/{sessionId}/submit
    // =========================================================

    [HttpPost(
        "stations/{sessionId:guid}/submit")]
    [Authorize(Roles = "Candidate")]
    public async Task<IActionResult> SubmitQuestionStation(
        Guid sessionId,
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
                            sessionId &&
                        x.CaosceCandidateAllocation
                            .CandidateId ==
                            candidateId.Value,
                    ct);

        if (session is null)
        {
            return NotFound(
                "CAOSCE station session was not found.");
        }

        if (!string.Equals(
                session.CaosceStation
                    .StationType,
                "Question",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Only Question stations can be submitted by the candidate through this endpoint.");
        }

        if (!string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                $"The Question station cannot be submitted because its status is '{session.Status}'.");
        }

        var questions =
            await db.CaosceStationQuestions
                .AsNoTracking()
                .Where(x =>
                    x.CaosceStationId ==
                        session.CaosceStationId &&
                    x.CaosceQuestion.IsActive &&
                    x.CaosceQuestion.Status ==
                        "Approved")
                .Select(x => new
                {
                    x.CaosceQuestionId,

                    x.CaosceQuestion
                        .MaximumMark
                })
                .ToListAsync(ct);

        if (questions.Count == 0)
        {
            return Conflict(
                "This Question station does not contain any approved questions.");
        }

        var answers =
            await db.CaosceQuestionAnswers
                .Where(x =>
                    x.CaosceStationSessionId ==
                    sessionId)
                .ToListAsync(ct);

        var score =
            answers.Sum(x =>
                x.AwardedMark);

        var maximumScore =
            questions.Sum(x =>
                x.MaximumMark);

        var percentageScore =
            maximumScore > 0
                ? Math.Round(
                    score /
                    maximumScore *
                    100,
                    2)
                : 0;

        // -----------------------------------------------------
        // Current station pass rule:
        //
        // station percentage >= overall CAOSCE pass percentage.
        //
        // We can later introduce a separate station pass mark.
        // -----------------------------------------------------

        var passMark =
            session
                .CaosceCandidateAllocation
                .CaosceExamination
                .PassMarkPercentage;

        var hasPassed =
            percentageScore >=
            passMark;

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

            StationCode =
                session.CaosceStation
                    .StationCode,

            StationName =
                session.CaosceStation
                    .Name,

            AnsweredQuestions =
                answers.Count,

            TotalQuestions =
                questions.Count,

            session.Score,

            session.MaximumScore,

            session.PercentageScore,

            PassMarkPercentage =
                passMark,

            session.HasPassed,

            session.CompletedAtUtc,

            session.Status,

            Message =
                "CAOSCE Question station submitted successfully."
        });
    }

    // =========================================================
    // RECALCULATE OVERALL CAOSCE
    //
    // IMPORTANT:
    //
    // The overall examination is NOT completed until:
    //
    // 3 Question stations
    // +
    // 3 Procedure stations
    // =
    // all 6 station sessions Completed.
    // =========================================================

    private async Task RecalculateAllocation(
        Guid allocationId,
        CancellationToken ct)
    {
        var allocation =
            await db.CaosceCandidateAllocations
                .Include(x =>
                    x.CaosceExamination)
                .Include(x =>
                    x.StationSessions)
                    .ThenInclude(x =>
                        x.CaosceStation)
                .SingleAsync(
                    x =>
                        x.Id ==
                        allocationId,
                    ct);

        var sessions =
            allocation
                .StationSessions
                .OrderBy(x =>
                    x.CaosceStation
                        .StationNumber)
                .ToList();

        // -----------------------------------------------------
        // Defensive validation
        // -----------------------------------------------------

        if (sessions.Count != 6)
        {
            allocation.Status =
                sessions.Any(x =>
                    !string.Equals(
                        x.Status,
                        "Pending",
                        StringComparison.OrdinalIgnoreCase))
                    ? "InProgress"
                    : "Pending";

            allocation.CompletedAtUtc =
                null;

            allocation.UpdatedAtUtc =
                DateTime.UtcNow;

            await db.SaveChangesAsync(ct);

            return;
        }

        var questionStationCount =
            sessions.Count(x =>
                string.Equals(
                    x.CaosceStation
                        .StationType,
                    "Question",
                    StringComparison.OrdinalIgnoreCase));

        var procedureStationCount =
            sessions.Count(x =>
                string.Equals(
                    x.CaosceStation
                        .StationType,
                    "Procedure",
                    StringComparison.OrdinalIgnoreCase));

        if (questionStationCount != 3 ||
            procedureStationCount != 3)
        {
            allocation.Status =
                "InProgress";

            allocation.CompletedAtUtc =
                null;

            allocation.UpdatedAtUtc =
                DateTime.UtcNow;

            await db.SaveChangesAsync(ct);

            return;
        }

        var completedSessions =
            sessions
                .Where(x =>
                    string.Equals(
                        x.Status,
                        "Completed",
                        StringComparison.OrdinalIgnoreCase))
                .ToList();

        var researchProject = await db.CaosceResearchProjectScores.AsNoTracking()
            .SingleOrDefaultAsync(x =>
                x.CaosceExaminationId == allocation.CaosceExaminationId &&
                x.CandidateId == allocation.CandidateId &&
                x.Status == "Submitted", ct);

        // -----------------------------------------------------
        // NOT ALL SIX COMPLETE
        // -----------------------------------------------------

        if (completedSessions.Count != 6)
        {
            allocation.Status =
                completedSessions.Count == 0 &&
                sessions.All(x =>
                    string.Equals(
                        x.Status,
                        "Pending",
                        StringComparison.OrdinalIgnoreCase))
                    ? "Pending"
                    : "InProgress";

            allocation.CompletedAtUtc =
                null;

            allocation.Score = completedSessions.Sum(x => x.Score) +
                (researchProject?.Score ?? 0);

            allocation.MaximumScore = sessions.Sum(x => x.MaximumScore) +
                allocation.CaosceExamination.ResearchProjectMaximumScore;

            allocation.PercentageScore =
                0;

            allocation.HasPassed =
                false;

            allocation.UpdatedAtUtc =
                DateTime.UtcNow;

            await db.SaveChangesAsync(ct);

            return;
        }

        // -----------------------------------------------------
        // ALL SIX STATIONS COMPLETE
        // -----------------------------------------------------

        if (researchProject is null)
        {
            allocation.Status = "InProgress";
            allocation.CompletedAtUtc = null;
            allocation.UpdatedAtUtc = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);
            return;
        }

        var totalScore = sessions.Sum(x => x.Score) + researchProject.Score;

        var maximumScore = sessions.Sum(x => x.MaximumScore) +
            allocation.CaosceExamination.ResearchProjectMaximumScore;

        var overallPercentage =
            maximumScore > 0
                ? Math.Round(
                    totalScore /
                    maximumScore *
                    100,
                    2)
                : 0;

        // -----------------------------------------------------
        // CHECK PROCEDURE CRITICAL FAILURES
        // -----------------------------------------------------

        var stationSessionIds =
            sessions
                .Select(x =>
                    x.Id)
                .ToArray();

        var criticalFailure =
            await db.CaosceChecklistScores
                .AsNoTracking()
                .AnyAsync(
                    x =>
                        stationSessionIds.Contains(
                            x.CaosceStationSessionId) &&
                        x.CriticalItemFailed,
                    ct);

        var overallPassMark =
            allocation
                .CaosceExamination
                .PassMarkPercentage;

        allocation.Score =
            totalScore;

        allocation.MaximumScore =
            maximumScore;

        allocation.PercentageScore =
            overallPercentage;

        allocation.HasPassed =
            overallPercentage >=
                overallPassMark &&
            !criticalFailure;

        allocation.Status =
            "Completed";

        allocation.CompletedAtUtc =
            DateTime.UtcNow;

        allocation.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
    }

       // =========================================================
    // CURRENT CANDIDATE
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

// =============================================================
// REQUEST MODELS
// =============================================================

public sealed class CreateCaosceCandidateAllocationRequest
{
    public Guid CaosceExaminationId { get; set; }

    public Guid CandidateId { get; set; }
}

public sealed class SaveCandidateCaosceQuestionAnswerRequest
{
    public Guid CaosceQuestionId { get; set; }

    public Guid SelectedOptionId { get; set; }
}
public sealed class ResetCaosceCandidateAttemptRequest
{
    public string Reason { get; set; }
        = string.Empty;
}


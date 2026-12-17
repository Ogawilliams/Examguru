using System.Security.Claims;
using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/examination-candidates")]
[Authorize]
public sealed class ExaminationCandidatesController(
    ExamGuruDbContext db) : ControllerBase
{
    // =========================================================
    // ADMIN / STAFF: GET ALL EXAMINATION ALLOCATIONS
    // GET /api/examination-candidates
    // =========================================================

    [HttpGet]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator,Invigilator")]
    public async Task<IActionResult> GetAll(
        [FromQuery] Guid? examinationId,
        [FromQuery] Guid? candidateId,
        CancellationToken ct)
    {
        var query =
            db.ExaminationCandidates
                .AsNoTracking()
                .AsQueryable();

        if (examinationId.HasValue)
        {
            query =
                query.Where(
                    x =>
                        x.ExaminationId ==
                        examinationId.Value);
        }

        if (candidateId.HasValue)
        {
            query =
                query.Where(
                    x =>
                        x.CandidateId ==
                        candidateId.Value);
        }

        var allocations =
            await query
                .OrderByDescending(
                    x => x.CreatedAtUtc)
                .Select(x => new
                {
                    AllocationId =
                        x.Id,

                    x.ExaminationId,

                    ExaminationName =
                        x.Examination.Name,

                    ExaminationCode =
                        x.Examination.Code,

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

                    CandidateStatus =
                        x.Candidate.Status,

                    CandidateEligibilityStatus =
                        x.Candidate
                            .EligibilityStatus,

                    x.Status,

                    Session =
                        db.ExaminationSessions
                            .Where(
                                s =>
                                    s.ExaminationCandidateId ==
                                    x.Id)
                            .OrderByDescending(
                                s =>
                                    s.CreatedAtUtc)
                            .Select(s => new
                            {
                                SessionId =
                                    s.Id,

                                s.Status,

                                s.StartedAtUtc,

                                s.ExpiresAtUtc,

                                s.SubmittedAtUtc,

                                s.IsResultPublished
                            })
                            .FirstOrDefault(),

                    x.CreatedAtUtc,
                    x.UpdatedAtUtc
                })
                .ToListAsync(ct);

        return Ok(allocations);
    }

    // =========================================================
    // CANDIDATE: GET MY EXAMINATIONS
    // GET /api/examination-candidates/my
    // =========================================================

    [HttpGet("my")]
    [Authorize(Roles = "Candidate")]
    public async Task<IActionResult> GetMyExaminations(
        CancellationToken ct)
    {
        var candidateIdValue =
            User.FindFirstValue(
                ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub")
            ?? User.FindFirstValue(
                "candidateId");

        if (!Guid.TryParse(
                candidateIdValue,
                out var candidateId))
        {
            return Unauthorized(new
            {
                message =
                    "Candidate identity could not be determined."
            });
        }

        var candidateExists =
            await db.Candidates
                .AsNoTracking()
                .AnyAsync(
                    x =>
                        x.Id ==
                        candidateId,
                    ct);

        if (!candidateExists)
        {
            return Unauthorized(new
            {
                message =
                    "Candidate account was not found."
            });
        }

        var examinations =
            await db.ExaminationCandidates
                .AsNoTracking()
                .Where(
                    x =>
                        x.CandidateId ==
                        candidateId)
                .OrderByDescending(
                    x =>
                        x.CreatedAtUtc)
                .Select(x => new
                {
                    AllocationId =
                        x.Id,

                    x.ExaminationId,

                    ExaminationName =
                        x.Examination.Name,

                    ExaminationCode =
                        x.Examination.Code,

                    x.Status,

                    Session =
                        db.ExaminationSessions
                            .Where(
                                s =>
                                    s.ExaminationCandidateId ==
                                    x.Id)
                            .OrderByDescending(
                                s =>
                                    s.CreatedAtUtc)
                            .Select(s => new
                            {
                                SessionId =
                                    s.Id,

                                s.Status,

                                s.StartedAtUtc,

                                s.ExpiresAtUtc,

                                s.SubmittedAtUtc,

                                s.IsResultPublished
                            })
                            .FirstOrDefault(),

                    x.CreatedAtUtc
                })
                .ToListAsync(ct);

        return Ok(examinations);
    }

    // =========================================================
    // ADMIN: ASSIGN ONE CANDIDATE TO EXAMINATION
    // POST /api/examination-candidates
    // =========================================================

    [HttpPost]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Create(
        CreateExaminationCandidateRequest request,
        CancellationToken ct)
    {
        var examination =
            await db.Examinations
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        request.ExaminationId,
                    ct);

        if (examination is null)
        {
            return BadRequest(
                "Examination does not exist.");
        }

        var candidate =
            await db.Candidates
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        request.CandidateId,
                    ct);

        if (candidate is null)
        {
            return BadRequest(
                "Candidate does not exist.");
        }

        if (!string.Equals(
                candidate.Status,
                "Active",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Only an active candidate can be assigned to an examination.");
        }

        var allocationExists =
            await db.ExaminationCandidates
                .AnyAsync(
                    x =>
                        x.ExaminationId ==
                            request.ExaminationId &&
                        x.CandidateId ==
                            request.CandidateId,
                    ct);

        if (allocationExists)
        {
            return Conflict(
                "Candidate has already been assigned to this examination.");
        }

        var allocation =
            new ExaminationCandidate
            {
                ExaminationId =
                    request.ExaminationId,

                CandidateId =
                    request.CandidateId,

                Status =
                    "Pending"
            };

        db.ExaminationCandidates
            .Add(allocation);

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            AllocationId =
                allocation.Id,

            allocation.ExaminationId,

            ExaminationName =
                examination.Name,

            ExaminationCode =
                examination.Code,

            allocation.CandidateId,

            candidate.ExaminationNumber,

            CandidateName =
                candidate.FirstName +
                " " +
                candidate.LastName,

            allocation.Status,

            Message =
                "Candidate assigned to examination successfully."
        });
    }

    // =========================================================
    // ADMIN: BULK ASSIGN CANDIDATES
    // POST /api/examination-candidates/bulk
    // =========================================================

    [HttpPost("bulk")]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> BulkCreate(
        BulkCreateExaminationCandidatesRequest request,
        CancellationToken ct)
    {
        if (request.ExaminationId == Guid.Empty)
        {
            return BadRequest(
                "Examination is required.");
        }

        if (request.CandidateIds is null ||
            request.CandidateIds.Count == 0)
        {
            return BadRequest(
                "Select at least one candidate.");
        }

        var examination =
            await db.Examinations
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        request.ExaminationId,
                    ct);

        if (examination is null)
        {
            return BadRequest(
                "Examination does not exist.");
        }

        var requestedCandidateIds =
            request.CandidateIds
                .Where(
                    id =>
                        id != Guid.Empty)
                .Distinct()
                .ToArray();

        if (requestedCandidateIds.Length == 0)
        {
            return BadRequest(
                "Select at least one valid candidate.");
        }

        var candidates =
            await db.Candidates
                .AsNoTracking()
                .Where(
                    x =>
                        requestedCandidateIds
                            .Contains(x.Id))
                .Select(x => new
                {
                    x.Id,
                    x.ExaminationNumber,
                    x.FirstName,
                    x.LastName,
                    x.Status
                })
                .ToListAsync(ct);

        if (candidates.Count !=
            requestedCandidateIds.Length)
        {
            return BadRequest(
                "One or more selected candidates do not exist.");
        }

        var inactiveCandidates =
            candidates
                .Where(
                    x =>
                        !string.Equals(
                            x.Status,
                            "Active",
                            StringComparison
                                .OrdinalIgnoreCase))
                .ToList();

        if (inactiveCandidates.Count > 0)
        {
            return Conflict(new
            {
                message =
                    "One or more selected candidates are not active.",

                Candidates =
                    inactiveCandidates
                        .Select(x => new
                        {
                            x.Id,
                            x.ExaminationNumber,

                            CandidateName =
                                x.FirstName +
                                " " +
                                x.LastName
                        })
                        .ToArray()
            });
        }

        var existingCandidateIds =
            await db.ExaminationCandidates
                .AsNoTracking()
                .Where(
                    x =>
                        x.ExaminationId ==
                            request.ExaminationId &&
                        requestedCandidateIds
                            .Contains(
                                x.CandidateId))
                .Select(
                    x =>
                        x.CandidateId)
                .ToListAsync(ct);

        var newCandidateIds =
            requestedCandidateIds
                .Except(
                    existingCandidateIds)
                .ToArray();

        var allocations =
            newCandidateIds
                .Select(
                    candidateId =>
                        new ExaminationCandidate
                        {
                            ExaminationId =
                                request.ExaminationId,

                            CandidateId =
                                candidateId,

                            Status =
                                "Pending"
                        })
                .ToList();

        if (allocations.Count > 0)
        {
            db.ExaminationCandidates
                .AddRange(
                    allocations);

            await db.SaveChangesAsync(ct);
        }

        return Ok(new
        {
            ExaminationId =
                request.ExaminationId,

            ExaminationName =
                examination.Name,

            Requested =
                requestedCandidateIds.Length,

            Assigned =
                allocations.Count,

            AlreadyAssigned =
                existingCandidateIds.Count,

            Message =
                $"{allocations.Count} candidate(s) assigned successfully."
        });
    }
}

// =============================================================
// REQUEST MODELS
// =============================================================

public sealed class CreateExaminationCandidateRequest
{
    public Guid ExaminationId { get; set; }

    public Guid CandidateId { get; set; }
}

public sealed class BulkCreateExaminationCandidatesRequest
{
    public Guid ExaminationId { get; set; }

    public List<Guid> CandidateIds { get; set; }
        = [];
}
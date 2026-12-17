using ExamGuru.Domain.Entities;
using ExamGuru.Domain.Enums;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/caosce-candidate-allocations")]
[Authorize]
public sealed class CaosceCandidateAllocationsController(
    ExamGuruDbContext db) : ControllerBase
{
    // =========================================================
    // GET ALL ALLOCATIONS
    //
    // GET /api/caosce-candidate-allocations
    //
    // Optional:
    // ?examinationId=<guid>
    // ?candidateId=<guid>
    // =========================================================

    [HttpGet]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Examiner,Invigilator")]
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

        var allocations =
            await query
                .OrderByDescending(x =>
                    x.CreatedAtUtc)
                .ThenBy(x =>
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

                    ExaminationStatus =
                        x.CaosceExamination.Status,

                    ExaminationDate =
                        x.CaosceExamination
                            .ExaminationDate,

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

                    EligibilityStatus =
                        x.Candidate
                            .EligibilityStatus,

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

                    PendingStations =
                        x.StationSessions.Count(s =>
                            s.Status ==
                            "Pending"),

                    InProgressStations =
                        x.StationSessions.Count(s =>
                            s.Status ==
                            "InProgress"),

                    x.CreatedAtUtc,

                    x.UpdatedAtUtc
                })
                .ToListAsync(ct);

        return Ok(allocations);
    }

    // =========================================================
    // GET ONE ALLOCATION
    //
    // GET /api/caosce-candidate-allocations/{id}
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

                    ExaminationDate =
                        x.CaosceExamination
                            .ExaminationDate,

                    Venue =
                        x.CaosceExamination.Venue,

                    ExaminationStatus =
                        x.CaosceExamination.Status,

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

                    EligibilityStatus =
                        x.Candidate
                            .EligibilityStatus,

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
                                SessionId =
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
                                        : null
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
    // DIAGNOSE CANDIDATE ELIGIBILITY
    //
    // GET
    // /api/caosce-candidate-allocations/diagnose/{examinationId}
    //
    // Temporary diagnostic endpoint.
    // Does NOT modify any data.
    // =========================================================

    [HttpGet("diagnose/{examinationId:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> DiagnoseEligibility(
        Guid examinationId,
        CancellationToken ct)
    {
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

        var totalCandidates =
            await db.Candidates
                .AsNoTracking()
                .CountAsync(ct);

        var activeCandidates =
            await db.Candidates
                .AsNoTracking()
                .CountAsync(
                    x => x.Status == "Active",
                    ct);

        var eligibleCandidates =
            await db.Candidates
                .AsNoTracking()
                .CountAsync(
                    x =>
                        x.EligibilityStatus ==
                        CandidateEligibilityStatus.Eligible,
                    ct);

        var programmeMatches =
            await db.Candidates
                .AsNoTracking()
                .CountAsync(
                    x =>
                        x.ProgrammeId ==
                        examination.ProgrammeId,
                    ct);

        var periodMatches =
            await db.Candidates
                .AsNoTracking()
                .CountAsync(
                    x =>
                        x.ExaminationPeriodId ==
                        examination.ExaminationPeriodId,
                    ct);

        var fullyEligible =
            await db.Candidates
                .AsNoTracking()
                .CountAsync(
                    x =>
                        x.Status == "Active" &&

                        x.EligibilityStatus ==
                        CandidateEligibilityStatus.Eligible &&

                        x.ProgrammeId ==
                        examination.ProgrammeId &&

                        x.ExaminationPeriodId ==
                        examination.ExaminationPeriodId,
                    ct);

        var alreadyAllocatedCandidates =
            await db.CaosceCandidateAllocations
                .AsNoTracking()
                .CountAsync(
                    x =>
                        x.CaosceExaminationId ==
                        examinationId,
                    ct);

        var allocatedCandidateIds =
            db.CaosceCandidateAllocations
                .AsNoTracking()
                .Where(
                    x =>
                        x.CaosceExaminationId ==
                        examinationId)
                .Select(x => x.CandidateId);

        var unallocatedFullyEligible =
            await db.Candidates
                .AsNoTracking()
                .CountAsync(
                    x =>
                        x.Status == "Active" &&

                        x.EligibilityStatus ==
                        CandidateEligibilityStatus.Eligible &&

                        x.ProgrammeId ==
                        examination.ProgrammeId &&

                        x.ExaminationPeriodId ==
                        examination.ExaminationPeriodId &&

                        !allocatedCandidateIds.Contains(x.Id),
                    ct);

        return Ok(new
        {
            examination = new
            {
                examination.Id,
                examination.Name,
                examination.Code,
                examination.Status,
                examination.ProgrammeId,
                examination.ExaminationPeriodId,
                examination.ExaminationDate
            },

            candidates = new
            {
                totalCandidates,
                activeCandidates,
                eligibleCandidates,
                programmeMatches,
                periodMatches,
                fullyEligible,
                alreadyAllocatedCandidates,
                unallocatedFullyEligible
            }
        });
    }
    // =========================================================
    // GET ELIGIBLE CANDIDATES FOR A CAOSCE EXAMINATION
    //
    // GET
    // /api/caosce-candidate-allocations/eligible-candidates/{examinationId}
    //
    // Candidates must:
    // - be Active
    // - be Eligible
    // - belong to the examination programme
    // - belong to the examination period
    // - not already be allocated
    // =========================================================

    [HttpGet(
        "eligible-candidates/{examinationId:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> GetEligibleCandidates(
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

        var alreadyAllocated =
            db.CaosceCandidateAllocations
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

                    !alreadyAllocated.Contains(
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

                    CandidateName =
                        x.FirstName +
                        " " +
                        x.LastName,

                    x.FirstName,

                    x.MiddleName,

                    x.LastName,

                    x.PhoneNumber,

                    x.EmailAddress,

                    x.ProgrammeId,

                    x.ExaminationPeriodId,

                    x.EligibilityStatus,

                    x.Status
                })
                .ToListAsync(ct);

        return Ok(candidates);
    }

    // =========================================================
    // ALLOCATE ONE CANDIDATE
    //
    // POST /api/caosce-candidate-allocations
    //
    // Automatically creates one station session for each of
    // the six CAOSCE stations.
    // =========================================================

    [HttpPost]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Create(
   	 CreateCaosceAllocationRequest request,
   	 CancellationToken ct)
    {
        var validation =
            await ValidateExaminationForAllocation(
                request.CaosceExaminationId,
                ct);

        if (validation.Error is not null)
        {
            return validation.Error;
        }

        var examination =
            validation.Examination!;

        var stations =
            validation.Stations!;

        var candidate =
            await db.Candidates
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        request.CandidateId,
                    ct);

        if (candidate is null)
        {
            return BadRequest(
                "Candidate was not found.");
        }

        var candidateValidation =
            ValidateCandidate(
                candidate,
                examination);

        if (candidateValidation is not null)
        {
            return candidateValidation;
        }

        var alreadyAllocated =
            await db.CaosceCandidateAllocations
                .AnyAsync(
                    x =>
                        x.CaosceExaminationId ==
                            examination.Id &&
                        x.CandidateId ==
                            candidate.Id,
                    ct);

        if (alreadyAllocated)
        {
            return Conflict(
                "This candidate has already been allocated to this CAOSCE examination.");
        }

        var allocation =
            CreateAllocation(
                examination,
                candidate,
                stations);

        db.CaosceCandidateAllocations
            .Add(allocation);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            return Conflict(
                "The candidate could not be allocated. The candidate may already be assigned to this CAOSCE examination.");
        }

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

                allocation
                    .CaosceExaminationId,

                ExaminationName =
                    examination.Name,

                allocation.CandidateId,

                CandidateName =
                    candidate.FirstName +
                    " " +
                    candidate.LastName,

                candidate.ExaminationNumber,

                allocation.Status,

                StationSessionsCreated =
                    allocation
                        .StationSessions
                        .Count,

                Message =
                    "Candidate allocated to CAOSCE successfully. Six station sessions were created."
            });
    }

    // =========================================================
    // BULK ALLOCATE CANDIDATES
    //
    // POST /api/caosce-candidate-allocations/bulk
    //
    // Useful from the frontend:
    // select examination
    // tick several candidates
    // allocate together
    // =========================================================

    [HttpPost("bulk")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> BulkCreate(
        BulkCreateCaosceCandidateAllocationRequest request,
        CancellationToken ct)
    {
        if (request.CandidateIds is null ||
            request.CandidateIds.Count == 0)
        {
            return BadRequest(
                "Select at least one candidate.");
        }

        var distinctCandidateIds =
            request.CandidateIds
                .Distinct()
                .ToArray();

        if (distinctCandidateIds.Length >
            10_000)
        {
            return BadRequest(
                "A maximum of 10,000 candidates can be allocated at one time.");
        }

        var validation =
            await ValidateExaminationForAllocation(
                request.CaosceExaminationId,
                ct);

        if (validation.Error is not null)
        {
            return validation.Error;
        }

        var examination =
            validation.Examination!;

        var stations =
            validation.Stations!;

        var candidates =
            await db.Candidates
                .Where(x =>
                    distinctCandidateIds
                        .Contains(
                            x.Id))
                .ToListAsync(ct);

        var existingCandidateIds =
            await db.CaosceCandidateAllocations
                .AsNoTracking()
                .Where(x =>
                    x.CaosceExaminationId ==
                        examination.Id &&
                    distinctCandidateIds
                        .Contains(
                            x.CandidateId))
                .Select(x =>
                    x.CandidateId)
                .ToListAsync(ct);

        var existingSet =
            existingCandidateIds
                .ToHashSet();

        var imported =
            new List<object>();

        var rejected =
            new List<object>();

        foreach (
            var candidateId
            in distinctCandidateIds)
        {
            var candidate =
                candidates
                    .FirstOrDefault(x =>
                        x.Id ==
                        candidateId);

            if (candidate is null)
            {
                rejected.Add(new
                {
                    CandidateId =
                        candidateId,

                    Reason =
                        "Candidate was not found."
                });

                continue;
            }

            if (existingSet.Contains(
                    candidate.Id))
            {
                rejected.Add(new
                {
                    CandidateId =
                        candidate.Id,

                    candidate
                        .ExaminationNumber,

                    CandidateName =
                        candidate.FirstName +
                        " " +
                        candidate.LastName,

                    Reason =
                        "Candidate is already allocated to this CAOSCE examination."
                });

                continue;
            }

            var candidateValidationMessage =
                GetCandidateValidationMessage(
                    candidate,
                    examination);

            if (candidateValidationMessage
                is not null)
            {
                rejected.Add(new
                {
                    CandidateId =
                        candidate.Id,

                    candidate
                        .ExaminationNumber,

                    CandidateName =
                        candidate.FirstName +
                        " " +
                        candidate.LastName,

                    Reason =
                        candidateValidationMessage
                });

                continue;
            }

            var allocation =
                CreateAllocation(
                    examination,
                    candidate,
                    stations);

            db.CaosceCandidateAllocations
                .Add(allocation);

            existingSet.Add(
                candidate.Id);

            imported.Add(new
            {
                AllocationId =
                    allocation.Id,

                CandidateId =
                    candidate.Id,

                candidate
                    .ExaminationNumber,

                CandidateName =
                    candidate.FirstName +
                    " " +
                    candidate.LastName,

                StationSessionsCreated =
                    allocation
                        .StationSessions
                        .Count
            });
        }

        if (imported.Count > 0)
        {
            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateException ex)
            {
                return Conflict(new
                {
                    message =
                        "The CAOSCE candidate allocation could not be completed because the database rejected one or more records.",

                    detail =
                        ex.InnerException
                            ?.Message ??
                        ex.Message
                });
            }
        }

        return Ok(new
        {
            ExaminationId =
                examination.Id,

            ExaminationName =
                examination.Name,

            Requested =
                distinctCandidateIds
                    .Length,

            Allocated =
                imported.Count,

            Rejected =
                rejected.Count,

            Allocations =
                imported,

            RejectedCandidates =
                rejected,

            Message =
                rejected.Count == 0
                    ? $"{imported.Count} candidate(s) allocated successfully."
                    : $"{imported.Count} candidate(s) allocated successfully and {rejected.Count} candidate(s) rejected."
        });
    }

    // =========================================================
    // REMOVE PENDING ALLOCATION
    //
    // DELETE
    // /api/caosce-candidate-allocations/{id}
    //
    // Important:
    // Once any station has started, allocation cannot simply
    // be deleted.
    // =========================================================

    [HttpDelete("{id:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Delete(
        Guid id,
        CancellationToken ct)
    {
        var allocation =
            await db.CaosceCandidateAllocations
                .Include(x =>
                    x.StationSessions)
                .Include(x =>
                    x.Candidate)
                .Include(x =>
                    x.CaosceExamination)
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

        var anyStarted =
            allocation
                .StationSessions
                .Any(x =>
                    !string.Equals(
                        x.Status,
                        "Pending",
                        StringComparison.OrdinalIgnoreCase));

        if (anyStarted)
        {
            return Conflict(
                "This allocation cannot be removed because one or more CAOSCE stations have already started.");
        }

        var candidateName =
            allocation.Candidate
                .FirstName +
            " " +
            allocation.Candidate
                .LastName;

        var examinationName =
            allocation
                .CaosceExamination
                .Name;

        db.CaosceCandidateAllocations
            .Remove(allocation);

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            allocation.Id,

            CandidateName =
                candidateName,

            ExaminationName =
                examinationName,

            Message =
                "CAOSCE candidate allocation was removed successfully."
        });
    }

    // =========================================================
    // VALIDATE EXAMINATION BEFORE ALLOCATION
    //
    // This is where we enforce your CAOSCE structure:
    //
    // EXACTLY 6 ACTIVE STATIONS
    // 3 Question Stations
    // 3 Procedure Stations
    // =========================================================

    private async Task<AllocationValidationResult>
        ValidateExaminationForAllocation(
            Guid examinationId,
            CancellationToken ct)
    {
        var examination =
            await db.CaosceExaminations
                .Include(x =>
                    x.Stations)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        examinationId,
                    ct);

if (examination is null)
{
    return new AllocationValidationResult
    {
        Error =
            NotFound(
                "CAOSCE examination was not found.")
    };
}

if (!string.Equals(
        examination.Status,
        "Draft",
        StringComparison.OrdinalIgnoreCase))
{
    return new AllocationValidationResult
    {
        Error =
            Conflict(
                "Candidates can only be allocated while the CAOSCE examination is Draft.")
    };
}
        var activeStations =
            examination
                .Stations
                .Where(x =>
                    x.IsActive)
                .OrderBy(x =>
                    x.StationNumber)
                .ToList();


        if (activeStations.Count != 6)
        {
            return new AllocationValidationResult
            {
                Error =
                    Conflict(new
                    {
                        message =
                            "A CAOSCE examination must have exactly six active stations before candidates can be allocated.",

                        activeStations =
                            activeStations.Count
                    })
            };
        }

        var questionStations =
            activeStations
                .Count(x =>
                    string.Equals(
                        x.StationType,
                        "Question",
                        StringComparison.OrdinalIgnoreCase));

        var procedureStations =
            activeStations
                .Count(x =>
                    string.Equals(
                        x.StationType,
                        "Procedure",
                        StringComparison.OrdinalIgnoreCase));

        if (questionStations != 3 ||
            procedureStations != 3)
        {
            return new AllocationValidationResult
            {
                Error =
                    Conflict(new
                    {
                        message =
                            "The CAOSCE examination must contain exactly three Question stations and three Procedure stations.",

                        questionStations,

                        procedureStations
                    })
            };
        }

        var stationNumbers =
            activeStations
                .Select(x =>
                    x.StationNumber)
                .OrderBy(x =>
                    x)
                .ToArray();

        var requiredNumbers =
            new[]
            {
                1,
                2,
                3,
                4,
                5,
                6
            };

        if (!stationNumbers
            .SequenceEqual(
                requiredNumbers))
        {
            return new AllocationValidationResult
            {
                Error =
                    Conflict(
                        "The six CAOSCE stations must use station numbers 1 through 6 without duplicates or gaps.")
            };
        }

        return new AllocationValidationResult
        {
            Examination =
                examination,

            Stations =
                activeStations
        };
    }

    // =========================================================
    // VALIDATE CANDIDATE
    // =========================================================

    private IActionResult?
        ValidateCandidate(
            Candidate candidate,
            CaosceExamination examination)
    {
        var error =
            GetCandidateValidationMessage(
                candidate,
                examination);

        return error is null
            ? null
            : BadRequest(
                error);
    }

    private static string?
        GetCandidateValidationMessage(
            Candidate candidate,
            CaosceExamination examination)
    {
        if (!string.Equals(
                candidate.Status,
                "Active",
                StringComparison.OrdinalIgnoreCase))
        {
            return
                "The candidate account is not active.";
        }

        if (candidate.EligibilityStatus !=
            CandidateEligibilityStatus
                .Eligible)
        {
            return
                "The candidate is not currently eligible for examination.";
        }

        if (candidate.ProgrammeId !=
            examination.ProgrammeId)
        {
            return
                "The candidate does not belong to the programme configured for this CAOSCE examination.";
        }

        if (candidate.ExaminationPeriodId !=
            examination
                .ExaminationPeriodId)
        {
            return
                "The candidate does not belong to the examination period configured for this CAOSCE examination.";
        }

        return null;
    }

    // =========================================================
    // CREATE ALLOCATION + SIX STATION SESSIONS
    // =========================================================

    private static CaosceCandidateAllocation
        CreateAllocation(
            CaosceExamination examination,
            Candidate candidate,
            IReadOnlyCollection<CaosceStation> stations)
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
                    stations.Sum(x =>
                        x.MaximumScore),

                PercentageScore =
                    0,

                HasPassed =
                    false,

                IsResultPublished =
                    false,

                ResultPublishedAtUtc =
                    null,

                CompletedAtUtc =
                    null
            };

        foreach (
            var station
            in stations
                .OrderBy(x =>
                    x.StationNumber))
        {
            allocation
                .StationSessions
                .Add(
                    new CaosceStationSession
                    {
                        CaosceStationId =
                            station.Id,

                        Status =
                            "Pending",

                        StartedAtUtc =
                            null,

                        CompletedAtUtc =
                            null,

                        Score =
                            0,

                        MaximumScore =
                            station
                                .MaximumScore,

                        PercentageScore =
                            0,

                        HasPassed =
                            false,

                        ExaminerUserId =
                            null,

                        ExaminerComments =
                            null
                    });
        }

        return allocation;
    }

    // =========================================================
    // INTERNAL RESULT
    // =========================================================

    private sealed class AllocationValidationResult
    {
        public CaosceExamination?
            Examination { get; set; }

        public List<CaosceStation>?
            Stations { get; set; }

        public IActionResult?
            Error { get; set; }
    }
}

// =============================================================
// REQUEST MODELS
// =============================================================

public sealed class CreateCaosceAllocationRequest
{
    public Guid CaosceExaminationId { get; set; }

    public Guid CandidateId { get; set; }
}

public sealed class BulkCreateCaosceCandidateAllocationRequest
{
    public Guid CaosceExaminationId { get; set; }

    public List<Guid> CandidateIds { get; set; }
        = new();
}
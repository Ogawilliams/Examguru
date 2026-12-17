using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/caosce-examinations")]
[Authorize]
public sealed class CaosceExaminationsController(
    ExamGuruDbContext db) : ControllerBase
{
    // =========================================================
    // GET ALL
    // =========================================================

    [HttpGet]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Examiner,Moderator")]
    public async Task<IActionResult> GetAll(
        CancellationToken ct)
    {
        var examinations =
            await db.CaosceExaminations
                .AsNoTracking()
                .OrderByDescending(x =>
                    x.ExaminationDate)
                .Select(x => new
                {
                    x.Id,
                    x.ProgrammeId,

                    ProgrammeName =
                        x.Programme.Name,

                    x.Code,
                    x.Name,
                    x.ExaminationDate,
                    x.Venue,
                    x.Instructions,
                    x.PassMarkPercentage,
                    x.Status,

                    StationCount =
                        x.Stations.Count,

                    ActiveStationCount =
                        x.Stations.Count(s =>
                            s.IsActive),

                    x.CreatedAtUtc,
                    x.UpdatedAtUtc
                })
                .ToListAsync(ct);

        return Ok(examinations);
    }

    // =========================================================
    // GET ONE
    // =========================================================

    [HttpGet("{id:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Examiner,Moderator")]
    public async Task<IActionResult> GetById(
        Guid id,
        CancellationToken ct)
    {
        var examination =
            await db.CaosceExaminations
                .AsNoTracking()
                .Where(x => x.Id == id)
                .Select(x => new
                {
                    x.Id,
                    x.ProgrammeId,

                    ProgrammeName =
                        x.Programme.Name,

                    x.Code,
                    x.Name,
                    x.ExaminationDate,
                    x.Venue,
                    x.Instructions,
                    x.PassMarkPercentage,
                    x.Status,

                    Stations =
                        x.Stations
                            .OrderBy(s =>
                                s.StationNumber)
                            .Select(s => new
                            {
                                s.Id,
                                s.StationNumber,
                                s.StationCode,
                                s.Name,
                                s.StationType,
                                s.DurationMinutes,
                                s.MaximumScore,
                                s.IsActive,

                                QuestionCount =
                                    s.Questions.Count,

                                ChecklistItemCount =
                                    s.ChecklistItems.Count(c =>
                                        c.IsActive),

                                ExaminerCount =
                                    s.ExaminerAssignments.Count(a =>
                                        a.IsActive)
                            })
                            .ToList(),

                    x.CreatedAtUtc,
                    x.UpdatedAtUtc
                })
                .SingleOrDefaultAsync(ct);

        if (examination is null)
        {
            return NotFound(
                "CAOSCE examination was not found.");
        }

        return Ok(examination);
    }

    // =========================================================
    // CREATE
    // =========================================================

    [HttpPost]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Create(
        CreateCaosceExaminationRequest request,
        CancellationToken ct)
    {
        if (request.ProgrammeId == Guid.Empty)
        {
            return BadRequest(
                "Programme is required.");
        }
        if (request.ExaminationPeriodId == Guid.Empty)
        {
            return BadRequest(
                "Examination period is required.");
        }


        if (string.IsNullOrWhiteSpace(
                request.Code))
        {
            return BadRequest(
                "Examination code is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.Name))
        {
            return BadRequest(
                "Examination name is required.");
        }

        if (request.PassMarkPercentage < 0 ||
            request.PassMarkPercentage > 100)
        {
            return BadRequest(
                "Pass mark percentage must be between 0 and 100.");
        }

        var programmeExists =
            await db.Programmes
                .AsNoTracking()
                .AnyAsync(
                    x =>
                        x.Id ==
                        request.ProgrammeId,
                    ct);

        if (!programmeExists)
        {
            return NotFound(
                "Programme was not found.");
        }

        var examinationPeriodExists =
            await db.ExaminationPeriods
                .AsNoTracking()
                .AnyAsync(
                    x => x.Id == request.ExaminationPeriodId,
                    ct);

        if (!examinationPeriodExists)
        {
            return NotFound(
                "Examination period was not found.");
        }

        var normalizedCode =
            request.Code
                .Trim()
                .ToUpperInvariant();

        var codeExists =
            await db.CaosceExaminations
                .AnyAsync(
                    x =>
                        x.Code ==
                        normalizedCode,
                    ct);

        if (codeExists)
        {
            return Conflict(
                $"CAOSCE examination code '{normalizedCode}' already exists.");
        }

        var examination =
            new CaosceExamination
            {
                ExaminationPeriodId =
                    request.ExaminationPeriodId,

                ProgrammeId =
                    request.ProgrammeId,

                Code =
                    normalizedCode,

                Name =
                    request.Name.Trim(),

                ExaminationDate =
                    request.ExaminationDate,

                Venue =
                    CleanOptional(
                        request.Venue),

                Instructions =
                    CleanOptional(
                        request.Instructions),

                PassMarkPercentage =
                    request.PassMarkPercentage,

                Status =
                    "Draft"
            };

        db.CaosceExaminations.Add(
            examination);

        await db.SaveChangesAsync(ct);

        return CreatedAtAction(
            nameof(GetById),
            new
            {
                id = examination.Id
            },
            new
            {
                examination.Id,
                examination.ProgrammeId,
                examination.Code,
                examination.Name,
                examination.ExaminationDate,
                examination.Venue,
                examination.Instructions,
                examination.PassMarkPercentage,
                examination.Status,

                Message =
                    "CAOSCE examination created successfully."
            });
    }

    // =========================================================
    // UPDATE
    // =========================================================

    [HttpPut("{id:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Update(
        Guid id,
        UpdateCaosceExaminationRequest request,
        CancellationToken ct)
    {
        var examination =
            await db.CaosceExaminations
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (examination is null)
        {
            return NotFound(
                "CAOSCE examination was not found.");
        }

        if (!IsDraft(examination.Status))
        {
            return Conflict(
                "Only Draft CAOSCE examinations can be changed.");
        }

        if (request.ProgrammeId == Guid.Empty)
        {
            return BadRequest(
                "Programme is required.");
        }
        if (request.ExaminationPeriodId == Guid.Empty)
        {
            return BadRequest(
                "Examination period is required.");
        }


        if (string.IsNullOrWhiteSpace(
                request.Code))
        {
            return BadRequest(
                "Examination code is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.Name))
        {
            return BadRequest(
                "Examination name is required.");
        }

        if (request.PassMarkPercentage < 0 ||
            request.PassMarkPercentage > 100)
        {
            return BadRequest(
                "Pass mark percentage must be between 0 and 100.");
        }

        var programmeExists =
            await db.Programmes
                .AsNoTracking()
                .AnyAsync(
                    x =>
                        x.Id ==
                        request.ProgrammeId,
                    ct);

        if (!programmeExists)
        {
            return NotFound(
                "Programme was not found.");
        }

        var examinationPeriodExists =
            await db.ExaminationPeriods
                .AsNoTracking()
                .AnyAsync(
                    x => x.Id == request.ExaminationPeriodId,
                    ct);

        if (!examinationPeriodExists)
        {
            return NotFound(
                "Examination period was not found.");
        }

        var normalizedCode =
            request.Code
                .Trim()
                .ToUpperInvariant();

        var duplicateCode =
            await db.CaosceExaminations
                .AnyAsync(
                    x =>
                        x.Id != id &&
                        x.Code ==
                            normalizedCode,
                    ct);

        if (duplicateCode)
        {
            return Conflict(
                $"CAOSCE examination code '{normalizedCode}' already exists.");
        }

        examination.ExaminationPeriodId =
            request.ExaminationPeriodId;

        examination.ProgrammeId =
            request.ProgrammeId;

        examination.Code =
            normalizedCode;

        examination.Name =
            request.Name.Trim();

        examination.ExaminationDate =
            request.ExaminationDate;

        examination.Venue =
            CleanOptional(
                request.Venue);

        examination.Instructions =
            CleanOptional(
                request.Instructions);

        examination.PassMarkPercentage =
            request.PassMarkPercentage;

        examination.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            examination.Id,
            examination.ProgrammeId,
            examination.Code,
            examination.Name,
            examination.ExaminationDate,
            examination.Venue,
            examination.Instructions,
            examination.PassMarkPercentage,
            examination.Status,
            examination.UpdatedAtUtc,

            Message =
                "CAOSCE examination updated successfully."
        });
    }

    // =========================================================
    // DELETE
    // =========================================================

    [HttpDelete("{id:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Delete(
        Guid id,
        CancellationToken ct)
    {
        var examination =
            await db.CaosceExaminations
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (examination is null)
        {
            return NotFound(
                "CAOSCE examination was not found.");
        }

        if (!IsDraft(examination.Status))
        {
            return Conflict(
                "Only Draft CAOSCE examinations can be deleted.");
        }

        var allocationsExist =
            await db.CaosceCandidateAllocations
                .AnyAsync(
                    x =>
                        x.CaosceExaminationId ==
                        id,
                    ct);

        if (allocationsExist)
        {
            return Conflict(
                "The examination cannot be deleted because candidate allocations already exist.");
        }

        db.CaosceExaminations.Remove(
            examination);

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            examination.Id,

            Message =
                "CAOSCE examination deleted successfully."
        });
    }

    // =========================================================
    // ACTIVATE EXAMINATION
    //
    // This is where we validate the complete station setup.
    // =========================================================

    [HttpPost("{id:guid}/activate")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Activate(
        Guid id,
        CancellationToken ct)
    {
        var examination =
            await db.CaosceExaminations
                .Include(x => x.Stations)
                    .ThenInclude(x =>
                        x.Questions)
                        .ThenInclude(x =>
                            x.CaosceQuestion)
                .Include(x => x.Stations)
                    .ThenInclude(x =>
                        x.ChecklistItems)
                .Include(x => x.Stations)
                    .ThenInclude(x =>
                        x.ExaminerAssignments)
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (examination is null)
        {
            return NotFound(
                "CAOSCE examination was not found.");
        }

        if (!IsDraft(examination.Status))
        {
            return Conflict(
                "Only a Draft CAOSCE examination can be activated.");
        }

        // -----------------------------------------------------
        // SIX-STATION RULE
        // -----------------------------------------------------

        if (examination.Stations.Count != 6)
        {
            return Conflict(
                "A CAOSCE examination must contain exactly six stations before activation.");
        }

        var stationNumbers =
            examination.Stations
                .Select(x => x.StationNumber)
                .OrderBy(x => x)
                .ToList();

        var requiredNumbers =
            Enumerable.Range(1, 6)
                .ToList();

        if (!stationNumbers.SequenceEqual(
                requiredNumbers))
        {
            return Conflict(
                "CAOSCE station numbers must be exactly 1 through 6.");
        }

        if (examination.Stations.Any(x =>
                !x.IsActive))
        {
            return Conflict(
                "All six CAOSCE stations must be active before the examination can be activated.");
        }

        // Research Project must be fully scored before CAOSCE activation.
        //if (examination.ResearchProjectMaximumScore <= 0)
        //    return Conflict("Research Project maximum score must be configured before activation.");

        //if (!examination.ResearchProjectExaminerUserId.HasValue)
        //return Conflict("A Research Project examiner must be assigned before activation.");

        //  var allocatedCandidateIds = await db.CaosceCandidateAllocations.AsNoTracking()
        //      .Where(x => x.CaosceExaminationId == examination.Id)
        //      .Select(x => x.CandidateId)
        //      .ToListAsync(ct);

        //   if (allocatedCandidateIds.Count == 0)
        //  return Conflict("At least one candidate must be allocated before activation.");

        //  var submittedProjectIds = await db.CaosceResearchProjectScores.AsNoTracking()
        //      .Where(x => x.CaosceExaminationId == examination.Id && x.Status == "Submitted")
        //      .Select(x => x.CandidateId)
        //      .ToListAsync(ct);

        //     var missingProjectScores = allocatedCandidateIds.Count(id => !submittedProjectIds.Contains(id));
        //   if (missingProjectScores > 0)
        //   return Conflict($"Research Project scores are still missing for {missingProjectScores} allocated candidate(s). Complete them before activation.");

        // -----------------------------------------------------
        // QUESTION STATIONS
        // -----------------------------------------------------

        var questionStations =
            examination.Stations
                .Where(x =>
                    string.Equals(
                        x.StationType,
                        "Question",
                        StringComparison.OrdinalIgnoreCase))
                .ToList();

        foreach (var station in questionStations)
        {
            if (station.Questions.Count == 0)
            {
                return Conflict(
                    $"Question Station {station.StationNumber} does not contain any CAOSCE questions.");
            }

            if (station.Questions.Any(x =>
                    !x.CaosceQuestion.IsActive))
            {
                return Conflict(
                    $"Question Station {station.StationNumber} contains an inactive CAOSCE question.");
            }

            if (station.Questions.Any(x =>
                    !string.Equals(
                        x.CaosceQuestion.Status,
                        "Approved",
                        StringComparison.OrdinalIgnoreCase)))
            {
                return Conflict(
                    $"Question Station {station.StationNumber} contains a CAOSCE question that has not been approved.");
            }

            if (station.Questions.Any(x =>
                    x.CaosceQuestion.ProgrammeId !=
                    examination.ProgrammeId))
            {
                return Conflict(
                    $"Question Station {station.StationNumber} contains a CAOSCE question belonging to another programme.");
            }

            var maximumScore =
                station.Questions.Sum(x =>
                    x.CaosceQuestion.MaximumMark);

            if (maximumScore <= 0)
            {
                return Conflict(
                    $"Question Station {station.StationNumber} does not have a valid maximum score.");
            }

            station.MaximumScore =
                maximumScore;

            station.UpdatedAtUtc =
                DateTime.UtcNow;
        }

        // -----------------------------------------------------
        // PROCEDURE STATIONS
        // -----------------------------------------------------

        var procedureStations =
            examination.Stations
                .Where(x =>
                    string.Equals(
                        x.StationType,
                        "Procedure",
                        StringComparison.OrdinalIgnoreCase))
                .ToList();

        // -----------------------------------------------------
        // EXACT STATION TYPE SPLIT
        // CAOSCE must be exactly 3 Question + 3 Procedure stations.
        // -----------------------------------------------------

        if (questionStations.Count != 3 ||
            procedureStations.Count != 3)
        {
            return Conflict(
                $"A CAOSCE examination must contain exactly 3 Question stations and 3 Procedure stations. Current setup: {questionStations.Count} Question, {procedureStations.Count} Procedure.");
        }

        foreach (var station in procedureStations)
        {
            var activeExaminerAssignments =
                station.ExaminerAssignments
                    .Count(x => x.IsActive);

            if (activeExaminerAssignments == 0)
            {
                return Conflict(
                    $"Procedure Station {station.StationNumber} must have at least one active examiner assigned before activation.");
            }

            var activeChecklistItems =
                station.ChecklistItems
                    .Where(x => x.IsActive)
                    .ToList();

            if (activeChecklistItems.Count == 0)
            {
                return Conflict(
                    $"Procedure Station {station.StationNumber} does not contain any active checklist items.");
            }

            var maximumScore =
                activeChecklistItems.Sum(x =>
                    x.MaximumMark);

            if (maximumScore <= 0)
            {
                return Conflict(
                    $"Procedure Station {station.StationNumber} does not have a valid maximum score.");
            }

            station.MaximumScore =
                maximumScore;

            station.UpdatedAtUtc =
                DateTime.UtcNow;
        }

        // -----------------------------------------------------
        // VALID STATION TYPES
        // -----------------------------------------------------

        var invalidStation =
            examination.Stations
                .FirstOrDefault(x =>
                    !string.Equals(
                        x.StationType,
                        "Question",
                        StringComparison.OrdinalIgnoreCase) &&
                    !string.Equals(
                        x.StationType,
                        "Procedure",
                        StringComparison.OrdinalIgnoreCase));

        if (invalidStation is not null)
        {
            return Conflict(
                $"Station {invalidStation.StationNumber} has an invalid station type.");
        }

        // -----------------------------------------------------
        // ACTIVATE
        // -----------------------------------------------------

        examination.Status =
            "Active";

        examination.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            examination.Id,
            examination.Code,
            examination.Name,
            examination.Status,

            StationCount =
                examination.Stations.Count,

            MaximumScore =
                examination.Stations.Sum(x =>
                    x.MaximumScore),

            Message =
                "CAOSCE examination activated successfully."
        });
    }

    // =========================================================
    // COMPLETE EXAMINATION
    // =========================================================

    [HttpPost("{id:guid}/complete")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Complete(
        Guid id,
        CancellationToken ct)
    {
        var examination =
            await db.CaosceExaminations
                .SingleOrDefaultAsync(
                    x => x.Id == id,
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
                "Only an Active CAOSCE examination can be completed.");
        }

        var incompleteAllocationExists =
            await db.CaosceCandidateAllocations
                .AnyAsync(
                    x =>
                        x.CaosceExaminationId ==
                            id &&
                        x.Status !=
                            "Completed",
                    ct);

        if (incompleteAllocationExists)
        {
            return Conflict(
                "The CAOSCE examination cannot be completed while candidate allocations remain incomplete.");
        }

        examination.Status =
            "Completed";

        examination.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            examination.Id,
            examination.Code,
            examination.Name,
            examination.Status,

            Message =
                "CAOSCE examination completed successfully."
        });
    }

    // =========================================================
    // HELPERS
    // =========================================================

    private static bool IsDraft(
        string status)
    {
        return string.Equals(
            status,
            "Draft",
            StringComparison.OrdinalIgnoreCase);
    }

    private static string? CleanOptional(
        string? value)
    {
        return string.IsNullOrWhiteSpace(value)
            ? null
            : value.Trim();
    }
}

// =============================================================
// REQUEST MODELS
// =============================================================

public sealed class CreateCaosceExaminationRequest
{
    public Guid ExaminationPeriodId { get; set; }

    public Guid ProgrammeId { get; set; }

    public string Name { get; set; }
        = string.Empty;

    public string Code { get; set; }
        = string.Empty;

    public decimal PassMarkPercentage { get; set; }

    public DateOnly? ExaminationDate { get; set; }

    public string? Venue { get; set; }

    public string? Instructions { get; set; }
}

public sealed class UpdateCaosceExaminationRequest
{
    public Guid ExaminationPeriodId { get; set; }

    public Guid ProgrammeId { get; set; }

    public string Name { get; set; }
        = string.Empty;

    public string Code { get; set; }
        = string.Empty;

    public decimal PassMarkPercentage { get; set; }

    public DateOnly? ExaminationDate { get; set; }

    public string? Venue { get; set; }

    public string? Instructions { get; set; }
}
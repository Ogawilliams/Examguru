using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/caosce-stations")]
[Authorize]
public sealed class CaosceStationsController(
    ExamGuruDbContext db) : ControllerBase
{
    // =========================================================
    // GET STATIONS FOR AN EXAMINATION
    // =========================================================

    [HttpGet]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Examiner,Moderator")]
    public async Task<IActionResult> GetAll(
        [FromQuery] Guid examinationId,
        CancellationToken ct)
    {
        var examinationExists =
            await db.CaosceExaminations
                .AsNoTracking()
                .AnyAsync(x => x.Id == examinationId, ct);

        if (!examinationExists)
        {
            return NotFound("CAOSCE examination was not found.");
        }

        var stations =
            await db.CaosceStations
                .AsNoTracking()
                .Where(x => x.CaosceExaminationId == examinationId)
                .OrderBy(x => x.StationNumber)
                .Select(x => new
                {
                    x.Id,
                    x.CaosceExaminationId,
                    x.StationNumber,
                    x.StationCode,
                    x.Name,
                    x.StationType,
                    x.DurationMinutes,
                    x.MaximumScore,
                    x.CandidateInstructions,
                    x.ExaminerInstructions,
                    x.IsActive,
                    QuestionCount = x.Questions.Count,
                    ChecklistItemCount =
                        x.ChecklistItems.Count(c => c.IsActive),
                    ExaminerCount =
                        x.ExaminerAssignments.Count(a => a.IsActive),
                    x.CreatedAtUtc,
                    x.UpdatedAtUtc
                })
                .ToListAsync(ct);

        return Ok(stations);
    }

    // =========================================================
    // GET ONE STATION
    // =========================================================

    [HttpGet("{id:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Examiner,Moderator")]
    public async Task<IActionResult> GetById(
        Guid id,
        CancellationToken ct)
    {
        var station =
            await db.CaosceStations
                .AsNoTracking()
                .Where(x => x.Id == id)
                .Select(x => new
                {
                    x.Id,
                    x.CaosceExaminationId,
                    ExaminationName = x.CaosceExamination.Name,
                    ExaminationCode = x.CaosceExamination.Code,
                    ExaminationStatus = x.CaosceExamination.Status,
                    x.StationNumber,
                    x.StationCode,
                    x.Name,
                    x.StationType,
                    x.DurationMinutes,
                    x.MaximumScore,
                    x.CandidateInstructions,
                    x.ExaminerInstructions,
                    x.IsActive,
                    Questions =
                        x.Questions
                            .OrderBy(q => q.DisplayOrder)
                            .Select(q => new
                            {
                                q.Id,
                                q.CaosceQuestionId,
                                q.DisplayOrder,
                                q.CaosceQuestion.QuestionText,
                                q.CaosceQuestion.QuestionType,
                                q.CaosceQuestion.DifficultyLevel,
                                q.CaosceQuestion.MaximumMark,
                                q.CaosceQuestion.Status,
                                q.CaosceQuestion.IsActive,
                                q.CaosceQuestion.ProgrammeId
                            })
                            .ToList(),
                    ChecklistItems =
                        x.ChecklistItems
                            .OrderBy(c => c.DisplayOrder)
                            .Select(c => new
                            {
                                c.Id,
                                c.DisplayOrder,
                                c.Criterion,
                                c.Description,
                                c.MaximumMark,
                                c.IsCritical,
                                c.IsActive
                            })
                            .ToList(),
                    Examiners =
                        x.ExaminerAssignments
                            .Where(a => a.IsActive)
                            .Select(a => new
                            {
                                AssignmentId = a.Id,
                                UserId = a.ExaminerUserId,
                                Name = a.ExaminerUser.FullName,
                                Username = a.ExaminerUser.Username
                            })
                            .ToList(),
                    x.CreatedAtUtc,
                    x.UpdatedAtUtc
                })
                .SingleOrDefaultAsync(ct);

        if (station is null)
        {
            return NotFound("CAOSCE station was not found.");
        }

        return Ok(station);
    }

    // =========================================================
    // CREATE STATION
    // =========================================================

    [HttpPost]
    [Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Create(
        CreateCaosceStationRequest request,
        CancellationToken ct)
    {
        var examination =
            await db.CaosceExaminations
                .Include(x => x.Stations)
                .SingleOrDefaultAsync(
                    x => x.Id == request.CaosceExaminationId,
                    ct);

        if (examination is null)
        {
            return NotFound("CAOSCE examination was not found.");
        }

        if (!IsDraft(examination.Status))
        {
            return Conflict(
                "Stations can only be configured while the CAOSCE examination is Draft.");
        }

        if (examination.Stations.Count >= 6)
        {
            return Conflict(
                "A CAOSCE examination cannot contain more than six stations.");
        }

        if (request.StationNumber < 1 || request.StationNumber > 6)
        {
            return BadRequest("Station number must be between 1 and 6.");
        }

        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return BadRequest("Station name is required.");
        }

        if (string.IsNullOrWhiteSpace(request.StationCode))
        {
            return BadRequest("Station code is required.");
        }

        var stationType = NormalizeStationType(request.StationType);

        if (stationType is null)
        {
            return BadRequest(
                "Station type must be either 'Question' or 'Procedure'.");
        }

        if (request.DurationMinutes <= 0 || request.DurationMinutes > 240)
        {
            return BadRequest(
                "Station duration must be between 1 and 240 minutes.");
        }

        if (examination.Stations.Any(
                x => x.StationNumber == request.StationNumber))
        {
            return Conflict(
                $"Station number {request.StationNumber} already exists.");
        }

        var normalizedCode =
            request.StationCode.Trim().ToUpperInvariant();

        if (examination.Stations.Any(x =>
                string.Equals(
                    x.StationCode,
                    normalizedCode,
                    StringComparison.OrdinalIgnoreCase)))
        {
            return Conflict(
                $"Station code '{normalizedCode}' already exists.");
        }

        var station = new CaosceStation
        {
            CaosceExaminationId = examination.Id,
            StationNumber = request.StationNumber,
            StationCode = normalizedCode,
            Name = request.Name.Trim(),
            StationType = stationType,
            DurationMinutes = request.DurationMinutes,
            MaximumScore = 0,
            CandidateInstructions =
                CleanOptional(request.CandidateInstructions),
            ExaminerInstructions =
                CleanOptional(request.ExaminerInstructions),
            IsActive = true
        };

        db.CaosceStations.Add(station);
        await db.SaveChangesAsync(ct);

        return CreatedAtAction(
            nameof(GetById),
            new { id = station.Id },
            new
            {
                station.Id,
                station.CaosceExaminationId,
                station.StationNumber,
                station.StationCode,
                station.Name,
                station.StationType,
                station.DurationMinutes,
                station.MaximumScore,
                station.IsActive,
                Message = "CAOSCE station created successfully."
            });
    }

    // =========================================================
    // UPDATE STATION
    // =========================================================

    [HttpPut("{id:guid}")]
    [Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Update(
        Guid id,
        UpdateCaosceStationRequest request,
        CancellationToken ct)
    {
        var station =
            await db.CaosceStations
                .Include(x => x.CaosceExamination)
                .Include(x => x.Questions)
                .Include(x => x.ChecklistItems)
                .SingleOrDefaultAsync(x => x.Id == id, ct);

        if (station is null)
        {
            return NotFound("CAOSCE station was not found.");
        }

        if (!IsDraft(station.CaosceExamination.Status))
        {
            return Conflict(
                "Stations can only be changed while the examination is Draft.");
        }

        if (request.StationNumber < 1 || request.StationNumber > 6)
        {
            return BadRequest("Station number must be between 1 and 6.");
        }

        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return BadRequest("Station name is required.");
        }

        if (string.IsNullOrWhiteSpace(request.StationCode))
        {
            return BadRequest("Station code is required.");
        }

        if (request.DurationMinutes <= 0 || request.DurationMinutes > 240)
        {
            return BadRequest(
                "Station duration must be between 1 and 240 minutes.");
        }

        var stationType = NormalizeStationType(request.StationType);

        if (stationType is null)
        {
            return BadRequest(
                "Station type must be either 'Question' or 'Procedure'.");
        }

        if (!string.Equals(
                station.StationType,
                stationType,
                StringComparison.OrdinalIgnoreCase) &&
            (station.Questions.Any() || station.ChecklistItems.Any()))
        {
            return Conflict(
                "Station type cannot be changed after content has been added.");
        }

        var duplicateNumber =
            await db.CaosceStations.AnyAsync(
                x =>
                    x.Id != id &&
                    x.CaosceExaminationId == station.CaosceExaminationId &&
                    x.StationNumber == request.StationNumber,
                ct);

        if (duplicateNumber)
        {
            return Conflict(
                $"Station number {request.StationNumber} already exists.");
        }

        var normalizedCode =
            request.StationCode.Trim().ToUpperInvariant();

        var duplicateCode =
            await db.CaosceStations.AnyAsync(
                x =>
                    x.Id != id &&
                    x.CaosceExaminationId == station.CaosceExaminationId &&
                    x.StationCode == normalizedCode,
                ct);

        if (duplicateCode)
        {
            return Conflict(
                $"Station code '{normalizedCode}' already exists.");
        }

        station.StationNumber = request.StationNumber;
        station.StationCode = normalizedCode;
        station.Name = request.Name.Trim();
        station.StationType = stationType;
        station.DurationMinutes = request.DurationMinutes;
        station.CandidateInstructions =
            CleanOptional(request.CandidateInstructions);
        station.ExaminerInstructions =
            CleanOptional(request.ExaminerInstructions);
        station.IsActive = request.IsActive;
        station.UpdatedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            station.Id,
            station.CaosceExaminationId,
            station.StationNumber,
            station.StationCode,
            station.Name,
            station.StationType,
            station.DurationMinutes,
            station.MaximumScore,
            station.IsActive,
            station.UpdatedAtUtc,
            Message = "CAOSCE station updated successfully."
        });
    }

    // =========================================================
    // DELETE STATION
    // =========================================================

    [HttpDelete("{id:guid}")]
    [Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Delete(
        Guid id,
        CancellationToken ct)
    {
        var station =
            await db.CaosceStations
                .Include(x => x.CaosceExamination)
                .SingleOrDefaultAsync(x => x.Id == id, ct);

        if (station is null)
        {
            return NotFound("CAOSCE station was not found.");
        }

        if (!IsDraft(station.CaosceExamination.Status))
        {
            return Conflict(
                "Only stations belonging to a Draft CAOSCE examination can be deleted.");
        }

        var sessionExists =
            await db.CaosceStationSessions
                .AnyAsync(x => x.CaosceStationId == id, ct);

        if (sessionExists)
        {
            return Conflict(
                "This station cannot be deleted because candidate station sessions already exist.");
        }

        db.CaosceStations.Remove(station);
        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            station.Id,
            Message = "CAOSCE station deleted successfully."
        });
    }

    // =========================================================
    // ADD CAOSCE QUESTION TO QUESTION STATION
    // =========================================================

    [HttpPost("{id:guid}/questions")]
    [Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> AddQuestion(
        Guid id,
        AddCaosceStationQuestionRequest request,
        CancellationToken ct)
    {
        var station =
            await db.CaosceStations
                .Include(x => x.CaosceExamination)
                .Include(x => x.Questions)
                .SingleOrDefaultAsync(x => x.Id == id, ct);

        if (station is null)
        {
            return NotFound("CAOSCE station was not found.");
        }

        if (!IsDraft(station.CaosceExamination.Status))
        {
            return Conflict(
                "Questions can only be configured while the examination is Draft.");
        }

        if (!string.Equals(
                station.StationType,
                "Question",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Questions can only be attached to a Question station.");
        }

        var question =
            await db.CaosceQuestions
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x => x.Id == request.CaosceQuestionId,
                    ct);

        if (question is null)
        {
            return NotFound("CAOSCE question was not found.");
        }

        if (!question.IsActive)
        {
            return Conflict("Only active CAOSCE questions can be added.");
        }

        if (!string.Equals(
                question.Status,
                "Approved",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict("Only approved CAOSCE questions can be added.");
        }

        if (!string.Equals(
                question.QuestionType,
                "SingleChoice",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Only SingleChoice CAOSCE questions are currently supported.");
        }

        if (question.ProgrammeId != station.CaosceExamination.ProgrammeId)
        {
            return Conflict(
                "The selected CAOSCE question belongs to a different programme.");
        }

        if (station.Questions.Any(
                x => x.CaosceQuestionId == question.Id))
        {
            return Conflict(
                "This CAOSCE question has already been added to the station.");
        }

        var displayOrder =
            request.DisplayOrder > 0
                ? request.DisplayOrder
                : station.Questions.Count + 1;

        if (station.Questions.Any(x => x.DisplayOrder == displayOrder))
        {
            return Conflict(
                $"Display order {displayOrder} is already being used.");
        }

        var stationQuestion = new CaosceStationQuestion
        {
            CaosceStationId = station.Id,
            CaosceQuestionId = question.Id,
            DisplayOrder = displayOrder
        };

        db.CaosceStationQuestions.Add(stationQuestion);
        await db.SaveChangesAsync(ct);

        var maximumScore =
            await RecalculateStationMaximumScore(station.Id, ct);

        return Ok(new
        {
            stationQuestion.Id,
            stationQuestion.CaosceStationId,
            stationQuestion.CaosceQuestionId,
            stationQuestion.DisplayOrder,
            question.QuestionText,
            question.MaximumMark,
            StationMaximumScore = maximumScore,
            Message = "CAOSCE question added to station successfully."
        });
    }

    // =========================================================
    // REMOVE QUESTION FROM STATION
    // =========================================================

    [HttpDelete("{stationId:guid}/questions/{stationQuestionId:guid}")]
    [Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> RemoveQuestion(
        Guid stationId,
        Guid stationQuestionId,
        CancellationToken ct)
    {
        var station =
            await db.CaosceStations
                .Include(x => x.CaosceExamination)
                .SingleOrDefaultAsync(x => x.Id == stationId, ct);

        if (station is null)
        {
            return NotFound("CAOSCE station was not found.");
        }

        if (!IsDraft(station.CaosceExamination.Status))
        {
            return Conflict(
                "Questions can only be removed while the examination is Draft.");
        }

        var stationQuestion =
            await db.CaosceStationQuestions
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == stationQuestionId &&
                        x.CaosceStationId == stationId,
                    ct);

        if (stationQuestion is null)
        {
            return NotFound("CAOSCE station question was not found.");
        }

        var answerExists =
            await db.CaosceQuestionAnswers
                .AsNoTracking()
                .AnyAsync(
                    x =>
                        x.CaosceQuestionId == stationQuestion.CaosceQuestionId &&
                        x.CaosceStationSession.CaosceStationId == stationId,
                    ct);

        if (answerExists)
        {
            return Conflict(
                "This question cannot be removed because candidate answers already exist for this station.");
        }

        db.CaosceStationQuestions.Remove(stationQuestion);
        await db.SaveChangesAsync(ct);

        var maximumScore =
            await RecalculateStationMaximumScore(stationId, ct);

        return Ok(new
        {
            stationQuestion.Id,
            StationMaximumScore = maximumScore,
            Message = "CAOSCE question removed successfully."
        });
    }

    // =========================================================
    // ADD PROCEDURE CHECKLIST ITEM
    // =========================================================

    [HttpPost("{id:guid}/checklist-items")]
    [Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> AddChecklistItem(
        Guid id,
        CreateCaosceChecklistItemRequest request,
        CancellationToken ct)
    {
        var station =
            await db.CaosceStations
                .Include(x => x.CaosceExamination)
                .Include(x => x.ChecklistItems)
                .SingleOrDefaultAsync(x => x.Id == id, ct);

        if (station is null)
        {
            return NotFound("CAOSCE station was not found.");
        }

        if (!IsDraft(station.CaosceExamination.Status))
        {
            return Conflict(
                "Checklist items can only be configured while the examination is Draft.");
        }

        if (!string.Equals(
                station.StationType,
                "Procedure",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Checklist items can only be added to a Procedure station.");
        }

        if (string.IsNullOrWhiteSpace(request.Criterion))
        {
            return BadRequest("Checklist criterion is required.");
        }

        if (request.MaximumMark <= 0)
        {
            return BadRequest(
                "Checklist maximum mark must be greater than zero.");
        }

        var displayOrder =
            request.DisplayOrder > 0
                ? request.DisplayOrder
                : station.ChecklistItems.Count + 1;

        if (station.ChecklistItems.Any(x => x.DisplayOrder == displayOrder))
        {
            return Conflict(
                $"Checklist display order {displayOrder} is already being used.");
        }

        var checklistItem = new CaosceChecklistItem
        {
            CaosceStationId = station.Id,
            DisplayOrder = displayOrder,
            Criterion = request.Criterion.Trim(),
            Description = CleanOptional(request.Description),
            MaximumMark = request.MaximumMark,
            IsCritical = request.IsCritical,
            IsActive = true
        };

        db.CaosceChecklistItems.Add(checklistItem);
        await db.SaveChangesAsync(ct);

        var maximumScore =
            await RecalculateStationMaximumScore(station.Id, ct);

        return Ok(new
        {
            checklistItem.Id,
            checklistItem.CaosceStationId,
            checklistItem.DisplayOrder,
            checklistItem.Criterion,
            checklistItem.Description,
            checklistItem.MaximumMark,
            checklistItem.IsCritical,
            checklistItem.IsActive,
            StationMaximumScore = maximumScore,
            Message = "Procedure checklist item created successfully."
        });
    }

    // =========================================================
    // UPDATE PROCEDURE CHECKLIST ITEM
    // =========================================================

    [HttpPut("{stationId:guid}/checklist-items/{checklistItemId:guid}")]
    [Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> UpdateChecklistItem(
        Guid stationId,
        Guid checklistItemId,
        UpdateCaosceChecklistItemRequest request,
        CancellationToken ct)
    {
        var station =
            await db.CaosceStations
                .Include(x => x.CaosceExamination)
                .Include(x => x.ChecklistItems)
                .SingleOrDefaultAsync(x => x.Id == stationId, ct);

        if (station is null)
        {
            return NotFound("CAOSCE station was not found.");
        }

        if (!IsDraft(station.CaosceExamination.Status))
        {
            return Conflict(
                "Checklist items can only be changed while the examination is Draft.");
        }

        if (!string.Equals(
                station.StationType,
                "Procedure",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Checklist items belong only to Procedure stations.");
        }

        var checklistItem =
            station.ChecklistItems.SingleOrDefault(x => x.Id == checklistItemId);

        if (checklistItem is null)
        {
            return NotFound("Checklist item was not found.");
        }

        if (string.IsNullOrWhiteSpace(request.Criterion))
        {
            return BadRequest("Checklist criterion is required.");
        }

        if (request.MaximumMark <= 0)
        {
            return BadRequest(
                "Checklist maximum mark must be greater than zero.");
        }

        if (request.DisplayOrder <= 0)
        {
            return BadRequest(
                "Checklist display order must be greater than zero.");
        }

        if (station.ChecklistItems.Any(
                x =>
                    x.Id != checklistItemId &&
                    x.DisplayOrder == request.DisplayOrder))
        {
            return Conflict(
                $"Checklist display order {request.DisplayOrder} is already being used.");
        }

        checklistItem.DisplayOrder = request.DisplayOrder;
        checklistItem.Criterion = request.Criterion.Trim();
        checklistItem.Description = CleanOptional(request.Description);
        checklistItem.MaximumMark = request.MaximumMark;
        checklistItem.IsCritical = request.IsCritical;
        checklistItem.IsActive = request.IsActive;
        checklistItem.UpdatedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        var maximumScore =
            await RecalculateStationMaximumScore(station.Id, ct);

        return Ok(new
        {
            checklistItem.Id,
            checklistItem.DisplayOrder,
            checklistItem.Criterion,
            checklistItem.Description,
            checklistItem.MaximumMark,
            checklistItem.IsCritical,
            checklistItem.IsActive,
            checklistItem.UpdatedAtUtc,
            StationMaximumScore = maximumScore,
            Message = "Procedure checklist item updated successfully."
        });
    }

    // =========================================================
    // DELETE PROCEDURE CHECKLIST ITEM
    // =========================================================

    [HttpDelete("{stationId:guid}/checklist-items/{checklistItemId:guid}")]
    [Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> DeleteChecklistItem(
        Guid stationId,
        Guid checklistItemId,
        CancellationToken ct)
    {
        var station =
            await db.CaosceStations
                .Include(x => x.CaosceExamination)
                .SingleOrDefaultAsync(x => x.Id == stationId, ct);

        if (station is null)
        {
            return NotFound("CAOSCE station was not found.");
        }

        if (!IsDraft(station.CaosceExamination.Status))
        {
            return Conflict(
                "Checklist items can only be deleted while the examination is Draft.");
        }

        var checklistItem =
            await db.CaosceChecklistItems
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == checklistItemId &&
                        x.CaosceStationId == stationId,
                    ct);

        if (checklistItem is null)
        {
            return NotFound("Checklist item was not found.");
        }

        var scoreExists =
            await db.CaosceChecklistScores
                .AnyAsync(
                    x => x.CaosceChecklistItemId == checklistItemId,
                    ct);

        if (scoreExists)
        {
            return Conflict(
                "The checklist item cannot be deleted because examiner scores already exist.");
        }

        db.CaosceChecklistItems.Remove(checklistItem);
        await db.SaveChangesAsync(ct);

        var maximumScore =
            await RecalculateStationMaximumScore(stationId, ct);

        return Ok(new
        {
            checklistItem.Id,
            StationMaximumScore = maximumScore,
            Message = "Procedure checklist item deleted successfully."
        });
    }

    // =========================================================
    // RECALCULATE MAXIMUM SCORE
    // =========================================================

    private async Task<decimal> RecalculateStationMaximumScore(
        Guid stationId,
        CancellationToken ct)
    {
        var station =
            await db.CaosceStations
                .Include(x => x.Questions)
                    .ThenInclude(x => x.CaosceQuestion)
                .Include(x => x.ChecklistItems)
                .SingleAsync(x => x.Id == stationId, ct);

        decimal maximumScore;

        if (string.Equals(
                station.StationType,
                "Question",
                StringComparison.OrdinalIgnoreCase))
        {
            maximumScore =
                station.Questions.Sum(x => x.CaosceQuestion.MaximumMark);
        }
        else if (string.Equals(
                     station.StationType,
                     "Procedure",
                     StringComparison.OrdinalIgnoreCase))
        {
            maximumScore =
                station.ChecklistItems
                    .Where(x => x.IsActive)
                    .Sum(x => x.MaximumMark);
        }
        else
        {
            maximumScore = 0;
        }

        station.MaximumScore = maximumScore;
        station.UpdatedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);
        return maximumScore;
    }

    // =========================================================
    // HELPERS
    // =========================================================

    private static bool IsDraft(string status) =>
        string.Equals(
            status,
            "Draft",
            StringComparison.OrdinalIgnoreCase);

    private static string? NormalizeStationType(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        if (value.Equals("Question", StringComparison.OrdinalIgnoreCase))
        {
            return "Question";
        }

        if (value.Equals("Procedure", StringComparison.OrdinalIgnoreCase))
        {
            return "Procedure";
        }

        return null;
    }

    private static string? CleanOptional(string? value) =>
        string.IsNullOrWhiteSpace(value)
            ? null
            : value.Trim();
}

// =============================================================
// REQUEST MODELS
// =============================================================

public sealed class CreateCaosceStationRequest
{
    public Guid CaosceExaminationId { get; set; }
    public int StationNumber { get; set; }
    public string StationCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string StationType { get; set; } = string.Empty;
    public int DurationMinutes { get; set; }
    public string? CandidateInstructions { get; set; }
    public string? ExaminerInstructions { get; set; }
}

public sealed class UpdateCaosceStationRequest
{
    public int StationNumber { get; set; }
    public string StationCode { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string StationType { get; set; } = string.Empty;
    public int DurationMinutes { get; set; }
    public string? CandidateInstructions { get; set; }
    public string? ExaminerInstructions { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class AddCaosceStationQuestionRequest
{
    public Guid CaosceQuestionId { get; set; }
    public int DisplayOrder { get; set; }
}

public sealed class CreateCaosceChecklistItemRequest
{
    public int DisplayOrder { get; set; }
    public string Criterion { get; set; } = string.Empty;
    public string? Description { get; set; }
    public decimal MaximumMark { get; set; }
    public bool IsCritical { get; set; }
}

public sealed class UpdateCaosceChecklistItemRequest
{
    public int DisplayOrder { get; set; }
    public string Criterion { get; set; } = string.Empty;
    public string? Description { get; set; }
    public decimal MaximumMark { get; set; }
    public bool IsCritical { get; set; }
    public bool IsActive { get; set; } = true;
}

using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
[Route("api/caosce-import")]
[RequestSizeLimit(2_000_000)]
public sealed class CaosceBulkImportController(ExamGuruDbContext db) : ControllerBase
{
    [HttpPost("questions")]
    public async Task<IActionResult> Questions(CaosceBulkQuestionImport request, CancellationToken ct)
    {
        if (request.Rows is null || request.Rows.Count is < 1 or > 300) return BadRequest("Import between 1 and 300 questions at a time.");
        if (!await db.Programmes.AnyAsync(x => x.Id == request.ProgrammeId && x.IsActive, ct)) return BadRequest("Select an active programme.");
        var errors = new List<string>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        for (var i = 0; i < request.Rows.Count; i++)
        {
            var row = request.Rows[i];
            if (row is null) { errors.Add($"Row {i + 2}: row is missing."); continue; }
            var options = new[] { row.OptionA, row.OptionB, row.OptionC, row.OptionD };
            var prefix = $"Row {i + 2}: ";
            if (string.IsNullOrWhiteSpace(row.QuestionText)) errors.Add(prefix + "QuestionText is required.");
            else if (!seen.Add(row.QuestionText.Trim())) errors.Add(prefix + "Duplicate question in this file.");
            if (row.MaximumMark <= 0) errors.Add(prefix + "MaximumMark must be greater than zero.");
            if (!new[] { "Easy", "Moderate", "Difficult" }.Contains(row.DifficultyLevel, StringComparer.OrdinalIgnoreCase)) errors.Add(prefix + "DifficultyLevel must be Easy, Moderate or Difficult.");
            if (options.Any(string.IsNullOrWhiteSpace)) errors.Add(prefix + "Options A, B, C and D are required.");
            else if (options.Select(x => x.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).Count() != 4) errors.Add(prefix + "Options must be distinct.");
            if (!new[] { "A", "B", "C", "D" }.Contains(row.CorrectOption, StringComparer.OrdinalIgnoreCase)) errors.Add(prefix + "CorrectOption must be A, B, C or D.");
        }
        if (errors.Count > 0) return BadRequest(new { message = "No questions imported. Correct these rows.", errors });
        var existing = await db.CaosceQuestions.AsNoTracking().Where(x => x.ProgrammeId == request.ProgrammeId).Select(x => x.QuestionText).ToListAsync(ct);
        var existingTexts = existing.Select(x => x.Trim()).ToHashSet(StringComparer.OrdinalIgnoreCase);
        for (var i = 0; i < request.Rows.Count; i++) if (existingTexts.Contains(request.Rows[i].QuestionText.Trim())) errors.Add($"Row {i + 2}: this question already exists in the programme.");
        if (errors.Count > 0) return Conflict(new { message = "No questions imported. Existing questions were found.", errors });
        foreach (var row in request.Rows)
        {
            var question = new CaosceQuestion { ProgrammeId = request.ProgrammeId, QuestionText = row.QuestionText.Trim(), MaximumMark = row.MaximumMark, DifficultyLevel = new[] { "Easy", "Moderate", "Difficult" }.Single(x => x.Equals(row.DifficultyLevel, StringComparison.OrdinalIgnoreCase)), Explanation = row.Explanation?.Trim(), Status = "Draft", QuestionType = "SingleChoice", IsActive = true };
            var options = new[] { row.OptionA, row.OptionB, row.OptionC, row.OptionD };
            for (var i = 0; i < 4; i++) question.Options.Add(new CaosceQuestionOption { OptionText = options[i].Trim(), DisplayOrder = i + 1, IsCorrect = row.CorrectOption.Equals(((char)('A' + i)).ToString(), StringComparison.OrdinalIgnoreCase) });
            db.CaosceQuestions.Add(question);
        }
        // One SaveChanges transaction writes questions and options together.
        await db.SaveChangesAsync(ct);
        return Ok(new { imported = request.Rows.Count, message = $"Imported {request.Rows.Count} Draft questions with options. Review and approve them before adding them to a station." });
    }

    [HttpPost("stations/{stationId:guid}/checklist")]
    public async Task<IActionResult> Checklist(Guid stationId, CaosceBulkChecklistImport request, CancellationToken ct)
    {
        if (request.Rows is null || request.Rows.Count is < 1 or > 300) return BadRequest("Import between 1 and 300 checklist items.");
        var station = await db.CaosceStations.Include(x => x.CaosceExamination).Include(x => x.ChecklistItems).SingleOrDefaultAsync(x => x.Id == stationId, ct);
        if (station is null) return NotFound("Station was not found.");
        if (!station.CaosceExamination.Status.Equals("Draft", StringComparison.OrdinalIgnoreCase)) return Conflict("Checklist imports require a Draft examination.");
        if (!station.StationType.Equals("Procedure", StringComparison.OrdinalIgnoreCase)) return Conflict("Checklist imports require a Procedure station.");
        var errors = new List<string>();
        var orders = station.ChecklistItems.Select(x => x.DisplayOrder).ToHashSet();
        for (var i = 0; i < request.Rows.Count; i++)
        {
            var row = request.Rows[i]; var prefix = $"Row {i + 2}: ";
            if (row is null) { errors.Add(prefix + "Row is missing."); continue; }
            if (string.IsNullOrWhiteSpace(row.Criterion)) errors.Add(prefix + "Criterion is required.");
            if (row.MaximumMark <= 0) errors.Add(prefix + "MaximumMark must be greater than zero.");
            if (row.DisplayOrder <= 0 || !orders.Add(row.DisplayOrder)) errors.Add(prefix + "DisplayOrder must be positive and unique, including existing items.");
        }
        if (errors.Count > 0) return BadRequest(new { message = "No checklist items imported.", errors });
        foreach (var row in request.Rows) db.CaosceChecklistItems.Add(new CaosceChecklistItem { CaosceStationId = station.Id, Criterion = row.Criterion.Trim(), Description = row.Description?.Trim(), DisplayOrder = row.DisplayOrder, MaximumMark = row.MaximumMark, IsCritical = row.IsCritical, IsActive = true });
        station.MaximumScore = station.ChecklistItems.Where(x => x.IsActive).Sum(x => x.MaximumMark);
        station.UpdatedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return Ok(new { imported = request.Rows.Count, station.MaximumScore, message = $"Imported {request.Rows.Count} checklist items." });
    }

    [HttpPost("stations/{stationId:guid}/questions")]
    public async Task<IActionResult> Assign(Guid stationId, CaosceBulkQuestionAssignment request, CancellationToken ct)
    {
        if (request.QuestionIds is null || request.QuestionIds.Count is < 1 or > 300 || request.QuestionIds.Distinct().Count() != request.QuestionIds.Count) return BadRequest("Select between 1 and 300 distinct questions.");
        var station = await db.CaosceStations.Include(x => x.CaosceExamination).Include(x => x.Questions).ThenInclude(x => x.CaosceQuestion).SingleOrDefaultAsync(x => x.Id == stationId, ct);
        if (station is null) return NotFound("Station was not found.");
        if (!station.CaosceExamination.Status.Equals("Draft", StringComparison.OrdinalIgnoreCase) || !station.StationType.Equals("Question", StringComparison.OrdinalIgnoreCase)) return Conflict("Bulk assignment requires a Question station in a Draft examination.");
        var questions = await db.CaosceQuestions.Where(x => request.QuestionIds.Contains(x.Id)).ToListAsync(ct);
        if (questions.Count != request.QuestionIds.Count || questions.Any(x => !x.IsActive || x.Status != "Approved" || x.QuestionType != "SingleChoice" || x.ProgrammeId != station.CaosceExamination.ProgrammeId || x.MaximumMark <= 0)) return Conflict("Every question must exist, be active and approved, and belong to this examination's programme.");
        if (station.Questions.Any(x => request.QuestionIds.Contains(x.CaosceQuestionId))) return Conflict("One or more questions are already assigned. Refresh and select only new questions.");
        var order = station.Questions.Select(x => x.DisplayOrder).DefaultIfEmpty(0).Max();
        var total = station.Questions.Sum(x => x.CaosceQuestion.MaximumMark) + questions.Sum(x => x.MaximumMark);
        foreach (var id in request.QuestionIds) db.CaosceStationQuestions.Add(new CaosceStationQuestion { CaosceStationId = station.Id, CaosceQuestionId = id, DisplayOrder = ++order });
        station.MaximumScore = total; station.UpdatedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return Ok(new { imported = questions.Count, message = $"Added {questions.Count} approved questions to the station." });
    }
}
public sealed class CaosceBulkQuestionImport { public Guid ProgrammeId { get; set; } public List<CaosceBulkQuestionImportRow> Rows { get; set; } = []; }
public sealed class CaosceBulkQuestionImportRow {
    public string QuestionText { get; set; } = ""; public string OptionA { get; set; } = ""; public string OptionB { get; set; } = ""; public string OptionC { get; set; } = ""; public string OptionD { get; set; } = "";
    public string CorrectOption { get; set; } = ""; public decimal MaximumMark { get; set; } = 1; public string DifficultyLevel { get; set; } = "Moderate"; public string? Explanation { get; set; }
}
public sealed class CaosceBulkChecklistImport { public List<CaosceBulkChecklistImportRow> Rows { get; set; } = []; }
public sealed class CaosceBulkChecklistImportRow { public int DisplayOrder { get; set; } public string Criterion { get; set; } = ""; public string? Description { get; set; } public decimal MaximumMark { get; set; } public bool IsCritical { get; set; } }
public sealed class CaosceBulkQuestionAssignment { public List<Guid> QuestionIds { get; set; } = []; }

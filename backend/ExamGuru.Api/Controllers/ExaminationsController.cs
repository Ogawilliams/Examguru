using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/examinations")]
[Authorize]
public sealed class ExaminationsController(
    ExamGuruDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] Guid? examinationPeriodId,
        [FromQuery] Guid? subjectId,
        CancellationToken ct)
    {
        var query = db.Examinations
            .AsNoTracking()
            .AsQueryable();

        if (examinationPeriodId.HasValue)
        {
            query = query.Where(
                x => x.ExaminationPeriodId ==
                     examinationPeriodId.Value);
        }

        if (subjectId.HasValue)
        {
            query = query.Where(
                x => x.SubjectId == subjectId.Value);
        }

        var examinations = await query
            .OrderByDescending(x => x.CreatedAtUtc)
            .Select(x => new
            {
                x.Id,
                x.ExaminationPeriodId,
                ExaminationPeriodName =
                    x.ExaminationPeriod.Name,

                x.SubjectId,
                SubjectName = x.Subject.Name,

                x.Name,
                x.Code,
                x.DurationMinutes,
                x.TotalQuestions,
                x.PassMarkPercentage,
                x.RandomizeQuestions,
                x.RandomizeOptions,
                x.Status,
                x.CreatedAtUtc,
                x.UpdatedAtUtc
            })
            .ToListAsync(ct);

        return Ok(examinations);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(
        Guid id,
        CancellationToken ct)
    {
        var examination = await db.Examinations
            .AsNoTracking()
            .Where(x => x.Id == id)
            .Select(x => new
            {
                x.Id,
                x.ExaminationPeriodId,
                ExaminationPeriodName =
                    x.ExaminationPeriod.Name,

                x.SubjectId,
                SubjectName = x.Subject.Name,

                x.Name,
                x.Code,
                x.DurationMinutes,
                x.TotalQuestions,
                x.PassMarkPercentage,
                x.RandomizeQuestions,
                x.RandomizeOptions,
                x.Status,
                x.CreatedAtUtc,
                x.UpdatedAtUtc
            })
            .SingleOrDefaultAsync(ct);

        if (examination is null)
        {
            return NotFound("Examination was not found.");
        }

        return Ok(examination);
    }

    [HttpPost]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Create(
        CreateExaminationRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return BadRequest(
                "Examination name is required.");
        }

        if (string.IsNullOrWhiteSpace(request.Code))
        {
            return BadRequest(
                "Examination code is required.");
        }

        if (request.DurationMinutes <= 0)
        {
            return BadRequest(
                "Examination duration must be greater than zero.");
        }

        if (request.TotalQuestions <= 0)
        {
            return BadRequest(
                "Total questions must be greater than zero.");
        }

        if (request.PassMarkPercentage < 0 ||
            request.PassMarkPercentage > 100)
        {
            return BadRequest(
                "Pass mark percentage must be between 0 and 100.");
        }

        var periodExists =
            await db.ExaminationPeriods.AnyAsync(
                x => x.Id == request.ExaminationPeriodId,
                ct);

        if (!periodExists)
        {
            return BadRequest(
                "The selected examination period does not exist.");
        }

        var subjectExists = await db.Subjects.AnyAsync(
            x => x.Id == request.SubjectId && x.IsActive,
            ct);

        if (!subjectExists)
        {
            return BadRequest(
                "The selected subject does not exist or is inactive.");
        }

        var normalisedCode =
            request.Code.Trim().ToUpperInvariant();

        var duplicateCodeExists =
            await db.Examinations.AnyAsync(
                x => x.Code.ToUpper() == normalisedCode,
                ct);

        if (duplicateCodeExists)
        {
            return Conflict(
                $"An examination with code '{normalisedCode}' already exists.");
        }

        var approvedQuestionCount =
            await db.Questions.CountAsync(
                x => x.SubjectId == request.SubjectId &&
                     x.Status == "Approved" &&
                     x.IsActive,
                ct);

        if (approvedQuestionCount <
            request.TotalQuestions)
        {
            return BadRequest(new
            {
                Message =
                    "There are not enough approved questions for this examination.",
                RequestedQuestions =
                    request.TotalQuestions,
                AvailableApprovedQuestions =
                    approvedQuestionCount
            });
        }

        var examination = new Examination
        {
            ExaminationPeriodId =
                request.ExaminationPeriodId,

            SubjectId = request.SubjectId,

            Name = request.Name.Trim(),
            Code = normalisedCode,
            DurationMinutes = request.DurationMinutes,
            TotalQuestions = request.TotalQuestions,
            PassMarkPercentage =
                request.PassMarkPercentage,

            RandomizeQuestions =
                request.RandomizeQuestions,

            RandomizeOptions =
                request.RandomizeOptions,

            Status = "Draft"
        };

        db.Examinations.Add(examination);
        await db.SaveChangesAsync(ct);

        return CreatedAtAction(
            nameof(GetById),
            new { id = examination.Id },
            new
            {
                examination.Id,
                examination.ExaminationPeriodId,
                examination.SubjectId,
                examination.Name,
                examination.Code,
                examination.DurationMinutes,
                examination.TotalQuestions,
                examination.PassMarkPercentage,
                examination.RandomizeQuestions,
                examination.RandomizeOptions,
                examination.Status,
                examination.CreatedAtUtc
            });
    }

    [HttpPatch("{id:guid}/status")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> ChangeStatus(
        Guid id,
        ChangeExaminationStatusRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Status))
        {
            return BadRequest(
                "Examination status is required.");
        }

        var examination = await db.Examinations
            .SingleOrDefaultAsync(
                x => x.Id == id,
                ct);

        if (examination is null)
        {
            return NotFound(
                "Examination was not found.");
        }

        var requestedStatus =
            request.Status.Trim();

        var normalisedStatus =
            requestedStatus.ToLowerInvariant() switch
            {
                "draft" => "Draft",
                "published" => "Published",
                "active" => "Active",
                "completed" => "Completed",
                "cancelled" => "Cancelled",
                _ => string.Empty
            };

        if (string.IsNullOrWhiteSpace(
                normalisedStatus))
        {
            return BadRequest(new
            {
                Message =
                    "Invalid examination status.",
                AllowedStatuses = new[]
                {
                    "Draft",
                    "Published",
                    "Active",
                    "Completed",
                    "Cancelled"
                }
            });
        }

        var validTransition =
            examination.Status switch
            {
                "Draft" =>
                    normalisedStatus == "Published" ||
                    normalisedStatus == "Cancelled",

                "Published" =>
                    normalisedStatus == "Active" ||
                    normalisedStatus == "Cancelled",

                "Active" =>
                    normalisedStatus == "Completed" ||
                    normalisedStatus == "Cancelled",

                _ => false
            };

        if (!validTransition)
        {
            return Conflict(new
            {
                Message =
                    $"An examination cannot move from '{examination.Status}' to '{normalisedStatus}'.",
                CurrentStatus =
                    examination.Status
            });
        }

        examination.Status = normalisedStatus;
        examination.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            examination.Id,
            examination.Name,
            examination.Code,
            examination.Status,
            examination.UpdatedAtUtc
        });
    }
}

public sealed class CreateExaminationRequest
{
    public Guid ExaminationPeriodId { get; set; }

    public Guid SubjectId { get; set; }

    public string Name { get; set; }
        = string.Empty;

    public string Code { get; set; }
        = string.Empty;

    public int DurationMinutes { get; set; }

    public int TotalQuestions { get; set; }

    public decimal PassMarkPercentage { get; set; }
        = 50;

    public bool RandomizeQuestions { get; set; }
        = true;

    public bool RandomizeOptions { get; set; }
        = true;
}

public sealed class ChangeExaminationStatusRequest
{
    public string Status { get; set; }
        = string.Empty;
}
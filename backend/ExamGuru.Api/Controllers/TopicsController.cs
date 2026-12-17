using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/topics")]
[Authorize]
public sealed class TopicsController(
    ExamGuruDbContext db) : ControllerBase
{
    // =========================================================
    // GET ALL TOPICS
    //
    // GET /api/topics
    // GET /api/topics?subjectId={subjectId}
    // =========================================================

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] Guid? subjectId,
        CancellationToken ct)
    {
        var query = db.SubjectTopics
            .AsNoTracking()
            .Include(x => x.Subject)
            .AsQueryable();

        if (subjectId.HasValue)
        {
            query = query.Where(
                x => x.SubjectId == subjectId.Value);
        }

        var topics = await query
            .OrderBy(x => x.Subject.Name)
            .ThenBy(x => x.DisplayOrder)
            .ThenBy(x => x.TopicName)
            .Select(x => new
            {
                x.Id,

                x.SubjectId,

                SubjectName =
                    x.Subject.Name,

                SubjectCode =
                    x.Subject.Code,

                x.TopicName,

                x.TopicCode,

                x.Description,

                x.DisplayOrder,

                x.IsActive,

                QuestionCount =
                    x.Questions.Count,

                x.CreatedAtUtc,

                x.UpdatedAtUtc
            })
            .ToListAsync(ct);

        return Ok(topics);
    }

    // =========================================================
    // GET ONE TOPIC
    //
    // GET /api/topics/{id}
    // =========================================================

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(
        Guid id,
        CancellationToken ct)
    {
        var topic = await db.SubjectTopics
            .AsNoTracking()
            .Where(x => x.Id == id)
            .Select(x => new
            {
                x.Id,

                x.SubjectId,

                SubjectName =
                    x.Subject.Name,

                SubjectCode =
                    x.Subject.Code,

                x.TopicName,

                x.TopicCode,

                x.Description,

                x.DisplayOrder,

                x.IsActive,

                QuestionCount =
                    x.Questions.Count,

                x.CreatedAtUtc,

                x.UpdatedAtUtc
            })
            .SingleOrDefaultAsync(ct);

        if (topic is null)
        {
            return NotFound(
                "Topic was not found.");
        }

        return Ok(topic);
    }

    // =========================================================
    // CREATE TOPIC
    //
    // POST /api/topics
    // =========================================================

    [HttpPost]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Create(
        CreateTopicRequest request,
        CancellationToken ct)
    {
        if (request.SubjectId == Guid.Empty)
        {
            return BadRequest(
                "Subject is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.TopicName))
        {
            return BadRequest(
                "Topic name is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.TopicCode))
        {
            return BadRequest(
                "Topic code is required.");
        }

        if (request.DisplayOrder < 0)
        {
            return BadRequest(
                "Display order cannot be negative.");
        }

        var subject =
            await db.Subjects
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                            request.SubjectId &&
                        x.IsActive,
                    ct);

        if (subject is null)
        {
            return BadRequest(
                "The selected subject does not exist or is inactive.");
        }

        var normalisedCode =
            request.TopicCode
                .Trim()
                .ToUpperInvariant();

        var duplicateCodeExists =
            await db.SubjectTopics
                .AnyAsync(
                    x =>
                        x.SubjectId ==
                            request.SubjectId &&
                        x.TopicCode
                            .ToUpper() ==
                            normalisedCode,
                    ct);

        if (duplicateCodeExists)
        {
            return Conflict(
                $"A topic with code '{normalisedCode}' already exists for this subject.");
        }

        var duplicateNameExists =
            await db.SubjectTopics
                .AnyAsync(
                    x =>
                        x.SubjectId ==
                            request.SubjectId &&
                        x.TopicName
                            .ToLower() ==
                            request.TopicName
                                .Trim()
                                .ToLower(),
                    ct);

        if (duplicateNameExists)
        {
            return Conflict(
                "A topic with this name already exists for the selected subject.");
        }

        var topic =
            new SubjectTopic
            {
                SubjectId =
                    request.SubjectId,

                TopicName =
                    request.TopicName.Trim(),

                TopicCode =
                    normalisedCode,

                Description =
                    CleanOptional(
                        request.Description),

                DisplayOrder =
                    request.DisplayOrder,

                IsActive =
                    request.IsActive
            };

        db.SubjectTopics.Add(
            topic);

        await db.SaveChangesAsync(
            ct);

        return CreatedAtAction(
            nameof(GetById),
            new
            {
                id = topic.Id
            },
            new
            {
                topic.Id,

                topic.SubjectId,

                SubjectName =
                    subject.Name,

                SubjectCode =
                    subject.Code,

                topic.TopicName,

                topic.TopicCode,

                topic.Description,

                topic.DisplayOrder,

                topic.IsActive,

                QuestionCount = 0,

                topic.CreatedAtUtc,

                topic.UpdatedAtUtc
            });
    }

    // =========================================================
    // UPDATE TOPIC
    //
    // PUT /api/topics/{id}
    // =========================================================

    [HttpPut("{id:guid}")]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Update(
        Guid id,
        UpdateTopicRequest request,
        CancellationToken ct)
    {
        var topic =
            await db.SubjectTopics
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (topic is null)
        {
            return NotFound(
                "Topic was not found.");
        }

        if (request.SubjectId == Guid.Empty)
        {
            return BadRequest(
                "Subject is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.TopicName))
        {
            return BadRequest(
                "Topic name is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.TopicCode))
        {
            return BadRequest(
                "Topic code is required.");
        }

        if (request.DisplayOrder < 0)
        {
            return BadRequest(
                "Display order cannot be negative.");
        }

        var subject =
            await db.Subjects
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                            request.SubjectId &&
                        x.IsActive,
                    ct);

        if (subject is null)
        {
            return BadRequest(
                "The selected subject does not exist or is inactive.");
        }

        var normalisedCode =
            request.TopicCode
                .Trim()
                .ToUpperInvariant();

        var duplicateCodeExists =
            await db.SubjectTopics
                .AnyAsync(
                    x =>
                        x.Id != id &&
                        x.SubjectId ==
                            request.SubjectId &&
                        x.TopicCode
                            .ToUpper() ==
                            normalisedCode,
                    ct);

        if (duplicateCodeExists)
        {
            return Conflict(
                $"A topic with code '{normalisedCode}' already exists for this subject.");
        }

        var normalisedName =
            request.TopicName
                .Trim();

        var duplicateNameExists =
            await db.SubjectTopics
                .AnyAsync(
                    x =>
                        x.Id != id &&
                        x.SubjectId ==
                            request.SubjectId &&
                        x.TopicName
                            .ToLower() ==
                            normalisedName
                                .ToLower(),
                    ct);

        if (duplicateNameExists)
        {
            return Conflict(
                "A topic with this name already exists for the selected subject.");
        }

        topic.SubjectId =
            request.SubjectId;

        topic.TopicName =
            normalisedName;

        topic.TopicCode =
            normalisedCode;

        topic.Description =
            CleanOptional(
                request.Description);

        topic.DisplayOrder =
            request.DisplayOrder;

        topic.IsActive =
            request.IsActive;

        topic.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(
            ct);

        return Ok(new
        {
            topic.Id,

            topic.SubjectId,

            SubjectName =
                subject.Name,

            SubjectCode =
                subject.Code,

            topic.TopicName,

            topic.TopicCode,

            topic.Description,

            topic.DisplayOrder,

            topic.IsActive,

            topic.UpdatedAtUtc
        });
    }

    // =========================================================
    // ACTIVATE / DEACTIVATE TOPIC
    //
    // PATCH /api/topics/{id}/status
    // =========================================================

    [HttpPatch("{id:guid}/status")]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> ChangeStatus(
        Guid id,
        ChangeTopicStatusRequest request,
        CancellationToken ct)
    {
        var topic =
            await db.SubjectTopics
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (topic is null)
        {
            return NotFound(
                "Topic was not found.");
        }

        topic.IsActive =
            request.IsActive;

        topic.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(
            ct);

        return Ok(new
        {
            topic.Id,

            topic.TopicName,

            topic.TopicCode,

            topic.IsActive,

            topic.UpdatedAtUtc
        });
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
}

// =============================================================
// REQUEST MODELS
// =============================================================

public sealed class CreateTopicRequest
{
    public Guid SubjectId { get; set; }

    public string TopicName { get; set; }
        = string.Empty;

    public string TopicCode { get; set; }
        = string.Empty;

    public string? Description { get; set; }

    public int DisplayOrder { get; set; }

    public bool IsActive { get; set; }
        = true;
}

public sealed class UpdateTopicRequest
{
    public Guid SubjectId { get; set; }

    public string TopicName { get; set; }
        = string.Empty;

    public string TopicCode { get; set; }
        = string.Empty;

    public string? Description { get; set; }

    public int DisplayOrder { get; set; }

    public bool IsActive { get; set; }
        = true;
}

public sealed class ChangeTopicStatusRequest
{
    public bool IsActive { get; set; }
}
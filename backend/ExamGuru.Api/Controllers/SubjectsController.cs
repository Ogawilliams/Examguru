using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/subjects")]
[Authorize]
public sealed class SubjectsController(
    ExamGuruDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] Guid? programmeId,
        CancellationToken ct)
    {
        var query = db.Subjects
            .AsNoTracking()
            .Include(x => x.Programme)
            .AsQueryable();

        if (programmeId.HasValue)
        {
            query = query.Where(x => x.ProgrammeId == programmeId.Value);
        }

        var subjects = await query
            .OrderBy(x => x.Name)
            .Select(x => new
            {
                x.Id,
                x.Name,
                x.Code,
                x.PassMarkPercentage,
                x.MaximumScore,
                x.IsActive,
                x.ProgrammeId,
                ProgrammeName = x.Programme.Name,
                x.CreatedAtUtc,
                x.UpdatedAtUtc
            })
            .ToListAsync(ct);

        return Ok(subjects);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(
        Guid id,
        CancellationToken ct)
    {
        var subject = await db.Subjects
            .AsNoTracking()
            .Include(x => x.Programme)
            .Where(x => x.Id == id)
            .Select(x => new
            {
                x.Id,
                x.Name,
                x.Code,
                x.PassMarkPercentage,
                x.MaximumScore,
                x.IsActive,
                x.ProgrammeId,
                ProgrammeName = x.Programme.Name,
                x.CreatedAtUtc,
                x.UpdatedAtUtc
            })
            .SingleOrDefaultAsync(ct);

        if (subject is null)
        {
            return NotFound("Subject was not found.");
        }

        return Ok(subject);
    }

    [HttpPost]
    [Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Create(
        CreateSubjectRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return BadRequest("Subject name is required.");
        }

        if (string.IsNullOrWhiteSpace(request.Code))
        {
            return BadRequest("Subject code is required.");
        }

        if (request.PassMarkPercentage < 0 ||
            request.PassMarkPercentage > 100)
        {
            return BadRequest(
                "Pass mark percentage must be between 0 and 100.");
        }

        if (request.MaximumScore <= 0)
        {
            return BadRequest(
                "Maximum score must be greater than zero.");
        }

        var programmeExists = await db.Programmes.AnyAsync(
            x => x.Id == request.ProgrammeId && x.IsActive,
            ct);

        if (!programmeExists)
        {
            return BadRequest(
                "The selected programme does not exist or is inactive.");
        }

        var duplicateCodeExists = await db.Subjects.AnyAsync(
            x => x.Code.ToLower() == request.Code.Trim().ToLower(),
            ct);

        if (duplicateCodeExists)
        {
            return Conflict("A subject with this code already exists.");
        }

        var subject = new Subject
        {
            ProgrammeId = request.ProgrammeId,
            Name = request.Name.Trim(),
            Code = request.Code.Trim().ToUpperInvariant(),
            PassMarkPercentage = request.PassMarkPercentage,
            MaximumScore = request.MaximumScore,
            IsActive = request.IsActive
        };

        db.Subjects.Add(subject);
        await db.SaveChangesAsync(ct);

        return CreatedAtAction(
            nameof(GetById),
            new { id = subject.Id },
            subject);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Update(
        Guid id,
        UpdateSubjectRequest request,
        CancellationToken ct)
    {
        var subject = await db.Subjects
            .SingleOrDefaultAsync(x => x.Id == id, ct);

        if (subject is null)
        {
            return NotFound("Subject was not found.");
        }

        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return BadRequest("Subject name is required.");
        }

        if (string.IsNullOrWhiteSpace(request.Code))
        {
            return BadRequest("Subject code is required.");
        }

        if (request.PassMarkPercentage < 0 ||
            request.PassMarkPercentage > 100)
        {
            return BadRequest(
                "Pass mark percentage must be between 0 and 100.");
        }

        if (request.MaximumScore <= 0)
        {
            return BadRequest(
                "Maximum score must be greater than zero.");
        }

        var programmeExists = await db.Programmes.AnyAsync(
            x => x.Id == request.ProgrammeId && x.IsActive,
            ct);

        if (!programmeExists)
        {
            return BadRequest(
                "The selected programme does not exist or is inactive.");
        }

        var duplicateCodeExists = await db.Subjects.AnyAsync(
            x => x.Id != id &&
                 x.Code.ToLower() == request.Code.Trim().ToLower(),
            ct);

        if (duplicateCodeExists)
        {
            return Conflict("A subject with this code already exists.");
        }

        subject.ProgrammeId = request.ProgrammeId;
        subject.Name = request.Name.Trim();
        subject.Code = request.Code.Trim().ToUpperInvariant();
        subject.PassMarkPercentage = request.PassMarkPercentage;
        subject.MaximumScore = request.MaximumScore;
        subject.IsActive = request.IsActive;
        subject.UpdatedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(subject);
    }

    [HttpPatch("{id:guid}/status")]
    [Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> ChangeStatus(
        Guid id,
        ChangeSubjectStatusRequest request,
        CancellationToken ct)
    {
        var subject = await db.Subjects
            .SingleOrDefaultAsync(x => x.Id == id, ct);

        if (subject is null)
        {
            return NotFound("Subject was not found.");
        }

        subject.IsActive = request.IsActive;
        subject.UpdatedAtUtc = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            subject.Id,
            subject.Name,
            subject.IsActive
        });
    }
}

public sealed record CreateSubjectRequest(
    Guid ProgrammeId,
    string Name,
    string Code,
    decimal PassMarkPercentage = 50,
    decimal MaximumScore = 100,
    bool IsActive = true);

public sealed record UpdateSubjectRequest(
    Guid ProgrammeId,
    string Name,
    string Code,
    decimal PassMarkPercentage,
    decimal MaximumScore,
    bool IsActive);

public sealed record ChangeSubjectStatusRequest(
    bool IsActive);
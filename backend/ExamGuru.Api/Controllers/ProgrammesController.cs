using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/programmes")]
[Authorize]
public sealed class ProgrammesController(
    ExamGuruDbContext db) : ControllerBase
{
    // =========================================================
    // GET ALL PROGRAMMES
    // GET /api/programmes
    // =========================================================

    [HttpGet]
    public async Task<IActionResult> GetAll(
        CancellationToken ct)
    {
        var programmes =
            await db.Programmes
                .AsNoTracking()
                .OrderBy(x => x.Name)
                .Select(x => new
                {
                    x.Id,
                    x.Name,
                    x.Code,
                    x.DurationMonths,
                    x.Description,
                    x.IsActive,

                    SubjectCount =
                        x.Subjects.Count,

                    x.CreatedAtUtc,
                    x.UpdatedAtUtc
                })
                .ToListAsync(ct);

        return Ok(programmes);
    }

    // =========================================================
    // GET ONE PROGRAMME
    // GET /api/programmes/{id}
    // =========================================================

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(
        Guid id,
        CancellationToken ct)
    {
        var programme =
            await db.Programmes
                .AsNoTracking()
                .Where(x => x.Id == id)
                .Select(x => new
                {
                    x.Id,
                    x.Name,
                    x.Code,
                    x.DurationMonths,
                    x.Description,
                    x.IsActive,

                    SubjectCount =
                        x.Subjects.Count,

                    x.CreatedAtUtc,
                    x.UpdatedAtUtc
                })
                .SingleOrDefaultAsync(ct);

        if (programme is null)
        {
            return NotFound(
                "Programme was not found.");
        }

        return Ok(programme);
    }

    // =========================================================
    // CREATE PROGRAMME
    // POST /api/programmes
    // =========================================================

    [HttpPost]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Create(
        CreateProgrammeRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(
                request.Name))
        {
            return BadRequest(
                "Programme name is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.Code))
        {
            return BadRequest(
                "Programme code is required.");
        }

        if (
            request.DurationMonths.HasValue &&
            request.DurationMonths.Value <= 0)
        {
            return BadRequest(
                "Programme duration must be greater than zero months.");
        }

        var normalisedCode =
            request.Code
                .Trim()
                .ToUpperInvariant();

        var duplicateCodeExists =
            await db.Programmes
                .AnyAsync(
                    x =>
                        x.Code.ToUpper() ==
                        normalisedCode,
                    ct);

        if (duplicateCodeExists)
        {
            return Conflict(
                $"A programme with code '{normalisedCode}' already exists.");
        }

        var normalisedName =
            request.Name.Trim();

        var duplicateNameExists =
            await db.Programmes
                .AnyAsync(
                    x =>
                        x.Name.ToLower() ==
                        normalisedName
                            .ToLower(),
                    ct);

        if (duplicateNameExists)
        {
            return Conflict(
                "A programme with this name already exists.");
        }

        var programme =
            new Programme
            {
                Name =
                    normalisedName,

                Code =
                    normalisedCode,

                DurationMonths =
                    request.DurationMonths,

                Description =
                    CleanOptional(
                        request.Description),

                IsActive =
                    request.IsActive
            };

        db.Programmes.Add(
            programme);

        await db.SaveChangesAsync(
            ct);

        return CreatedAtAction(
            nameof(GetById),
            new
            {
                id =
                    programme.Id
            },
            new
            {
                programme.Id,
                programme.Name,
                programme.Code,
                programme.DurationMonths,
                programme.Description,
                programme.IsActive,
                SubjectCount = 0,
                programme.CreatedAtUtc,
                programme.UpdatedAtUtc
            });
    }

    // =========================================================
    // UPDATE PROGRAMME
    // PUT /api/programmes/{id}
    // =========================================================

    [HttpPut("{id:guid}")]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Update(
        Guid id,
        UpdateProgrammeRequest request,
        CancellationToken ct)
    {
        var programme =
            await db.Programmes
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (programme is null)
        {
            return NotFound(
                "Programme was not found.");
        }

        if (string.IsNullOrWhiteSpace(
                request.Name))
        {
            return BadRequest(
                "Programme name is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.Code))
        {
            return BadRequest(
                "Programme code is required.");
        }

        if (
            request.DurationMonths.HasValue &&
            request.DurationMonths.Value <= 0)
        {
            return BadRequest(
                "Programme duration must be greater than zero months.");
        }

        var normalisedCode =
            request.Code
                .Trim()
                .ToUpperInvariant();

        var duplicateCodeExists =
            await db.Programmes
                .AnyAsync(
                    x =>
                        x.Id != id &&
                        x.Code.ToUpper() ==
                        normalisedCode,
                    ct);

        if (duplicateCodeExists)
        {
            return Conflict(
                $"A programme with code '{normalisedCode}' already exists.");
        }

        var normalisedName =
            request.Name.Trim();

        var duplicateNameExists =
            await db.Programmes
                .AnyAsync(
                    x =>
                        x.Id != id &&
                        x.Name.ToLower() ==
                        normalisedName
                            .ToLower(),
                    ct);

        if (duplicateNameExists)
        {
            return Conflict(
                "A programme with this name already exists.");
        }

        programme.Name =
            normalisedName;

        programme.Code =
            normalisedCode;

        programme.DurationMonths =
            request.DurationMonths;

        programme.Description =
            CleanOptional(
                request.Description);

        programme.IsActive =
            request.IsActive;

        programme.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(
            ct);

        return Ok(new
        {
            programme.Id,
            programme.Name,
            programme.Code,
            programme.DurationMonths,
            programme.Description,
            programme.IsActive,
            programme.UpdatedAtUtc
        });
    }

    // =========================================================
    // CHANGE PROGRAMME STATUS
    // PATCH /api/programmes/{id}/status
    // =========================================================

    [HttpPatch("{id:guid}/status")]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> ChangeStatus(
        Guid id,
        ChangeProgrammeStatusRequest request,
        CancellationToken ct)
    {
        var programme =
            await db.Programmes
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (programme is null)
        {
            return NotFound(
                "Programme was not found.");
        }

        programme.IsActive =
            request.IsActive;

        programme.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(
            ct);

        return Ok(new
        {
            programme.Id,
            programme.Name,
            programme.Code,
            programme.IsActive,
            programme.UpdatedAtUtc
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

public sealed class CreateProgrammeRequest
{
    public string Name { get; set; }
        = string.Empty;

    public string Code { get; set; }
        = string.Empty;

    public int? DurationMonths { get; set; }

    public string? Description { get; set; }

    public bool IsActive { get; set; }
        = true;
}

public sealed class UpdateProgrammeRequest
{
    public string Name { get; set; }
        = string.Empty;

    public string Code { get; set; }
        = string.Empty;

    public int? DurationMonths { get; set; }

    public string? Description { get; set; }

    public bool IsActive { get; set; }
        = true;
}

public sealed class ChangeProgrammeStatusRequest
{
    public bool IsActive { get; set; }
}
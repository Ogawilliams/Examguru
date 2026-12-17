using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/institutions")]
[Authorize]
public sealed class InstitutionsController(
    ExamGuruDbContext db) : ControllerBase
{
    // =========================================================
    // GET ALL INSTITUTIONS
    // GET /api/institutions
    // =========================================================

    [HttpGet]
    public async Task<IActionResult> GetAll(
        CancellationToken ct)
    {
        var institutions =
            await db.Institutions
                .AsNoTracking()
                .OrderBy(x => x.Name)
                .Select(x => new
                {
                    x.Id,
                    x.Name,
                    x.Code,
                    x.Address,
                    x.City,
                    x.State,
                    x.PhoneNumber,
                    x.Email,
                    x.IsActive,
                    x.CreatedAtUtc,
                    x.UpdatedAtUtc
                })
                .ToListAsync(ct);

        return Ok(institutions);
    }

    // =========================================================
    // GET ONE INSTITUTION
    // GET /api/institutions/{id}
    // =========================================================

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(
        Guid id,
        CancellationToken ct)
    {
        var institution =
            await db.Institutions
                .AsNoTracking()
                .Where(x => x.Id == id)
                .Select(x => new
                {
                    x.Id,
                    x.Name,
                    x.Code,
                    x.Address,
                    x.City,
                    x.State,
                    x.PhoneNumber,
                    x.Email,
                    x.IsActive,
                    x.CreatedAtUtc,
                    x.UpdatedAtUtc
                })
                .SingleOrDefaultAsync(ct);

        if (institution is null)
        {
            return NotFound(
                "Institution was not found.");
        }

        return Ok(institution);
    }

    // =========================================================
    // CREATE INSTITUTION
    // POST /api/institutions
    // =========================================================

    [HttpPost]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Create(
        CreateInstitutionRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(
                request.Name))
        {
            return BadRequest(
                "Institution name is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.Code))
        {
            return BadRequest(
                "Institution code is required.");
        }

        var normalisedCode =
            request.Code
                .Trim()
                .ToUpperInvariant();

        var duplicateCodeExists =
            await db.Institutions
                .AnyAsync(
                    x =>
                        x.Code.ToUpper() ==
                        normalisedCode,
                    ct);

        if (duplicateCodeExists)
        {
            return Conflict(
                $"An institution with code '{normalisedCode}' already exists.");
        }

        var duplicateNameExists =
            await db.Institutions
                .AnyAsync(
                    x =>
                        x.Name.ToLower() ==
                        request.Name
                            .Trim()
                            .ToLower(),
                    ct);

        if (duplicateNameExists)
        {
            return Conflict(
                "An institution with this name already exists.");
        }

        var institution =
            new Institution
            {
                Name =
                    request.Name.Trim(),

                Code =
                    normalisedCode,

                Address =
                    CleanOptional(
                        request.Address),

                City =
                    CleanOptional(
                        request.City),

                State =
                    CleanOptional(
                        request.State),

                PhoneNumber =
                    CleanOptional(
                        request.PhoneNumber),

                Email =
                    CleanOptional(
                        request.Email),

                IsActive =
                    request.IsActive
            };

        db.Institutions.Add(
            institution);

        await db.SaveChangesAsync(
            ct);

        return CreatedAtAction(
            nameof(GetById),
            new
            {
                id =
                    institution.Id
            },
            new
            {
                institution.Id,
                institution.Name,
                institution.Code,
                institution.Address,
                institution.City,
                institution.State,
                institution.PhoneNumber,
                institution.Email,
                institution.IsActive,
                institution.CreatedAtUtc,
                institution.UpdatedAtUtc
            });
    }

    // =========================================================
    // UPDATE INSTITUTION
    // PUT /api/institutions/{id}
    // =========================================================

    [HttpPut("{id:guid}")]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Update(
        Guid id,
        UpdateInstitutionRequest request,
        CancellationToken ct)
    {
        var institution =
            await db.Institutions
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (institution is null)
        {
            return NotFound(
                "Institution was not found.");
        }

        if (string.IsNullOrWhiteSpace(
                request.Name))
        {
            return BadRequest(
                "Institution name is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.Code))
        {
            return BadRequest(
                "Institution code is required.");
        }

        var normalisedCode =
            request.Code
                .Trim()
                .ToUpperInvariant();

        var duplicateCodeExists =
            await db.Institutions
                .AnyAsync(
                    x =>
                        x.Id != id &&
                        x.Code.ToUpper() ==
                        normalisedCode,
                    ct);

        if (duplicateCodeExists)
        {
            return Conflict(
                $"An institution with code '{normalisedCode}' already exists.");
        }

        var normalisedName =
            request.Name.Trim();

        var duplicateNameExists =
            await db.Institutions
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
                "An institution with this name already exists.");
        }

        institution.Name =
            normalisedName;

        institution.Code =
            normalisedCode;

        institution.Address =
            CleanOptional(
                request.Address);

        institution.City =
            CleanOptional(
                request.City);

        institution.State =
            CleanOptional(
                request.State);

        institution.PhoneNumber =
            CleanOptional(
                request.PhoneNumber);

        institution.Email =
            CleanOptional(
                request.Email);

        institution.IsActive =
            request.IsActive;

        institution.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(
            ct);

        return Ok(new
        {
            institution.Id,
            institution.Name,
            institution.Code,
            institution.Address,
            institution.City,
            institution.State,
            institution.PhoneNumber,
            institution.Email,
            institution.IsActive,
            institution.UpdatedAtUtc
        });
    }

    // =========================================================
    // CHANGE INSTITUTION STATUS
    // PATCH /api/institutions/{id}/status
    // =========================================================

    [HttpPatch("{id:guid}/status")]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> ChangeStatus(
        Guid id,
        ChangeInstitutionStatusRequest request,
        CancellationToken ct)
    {
        var institution =
            await db.Institutions
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (institution is null)
        {
            return NotFound(
                "Institution was not found.");
        }

        institution.IsActive =
            request.IsActive;

        institution.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(
            ct);

        return Ok(new
        {
            institution.Id,
            institution.Name,
            institution.Code,
            institution.IsActive,
            institution.UpdatedAtUtc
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

public sealed class CreateInstitutionRequest
{
    public string Name { get; set; }
        = string.Empty;

    public string Code { get; set; }
        = string.Empty;

    public string? Address { get; set; }

    public string? City { get; set; }

    public string? State { get; set; }

    public string? PhoneNumber { get; set; }

    public string? Email { get; set; }

    public bool IsActive { get; set; }
        = true;
}

public sealed class UpdateInstitutionRequest
{
    public string Name { get; set; }
        = string.Empty;

    public string Code { get; set; }
        = string.Empty;

    public string? Address { get; set; }

    public string? City { get; set; }

    public string? State { get; set; }

    public string? PhoneNumber { get; set; }

    public string? Email { get; set; }

    public bool IsActive { get; set; }
        = true;
}

public sealed class ChangeInstitutionStatusRequest
{
    public bool IsActive { get; set; }
}
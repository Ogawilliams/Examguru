using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/examination-periods")]
[Authorize]
public sealed class ExaminationPeriodsController(
    ExamGuruDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(
        CancellationToken ct)
    {
        var periods = await db.ExaminationPeriods
            .AsNoTracking()
            .OrderByDescending(x => x.Year)
            .ThenBy(x => x.Name)
            .ToListAsync(ct);

        return Ok(periods);
    }

    [HttpPost]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Create(
        CreateExaminationPeriodRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return BadRequest(
                "Examination name is required.");
        }

        if (request.StartDate > request.EndDate)
        {
            return BadRequest(
                "The start date cannot be after the end date.");
        }

        var period = new ExaminationPeriod
        {
            Name = request.Name.Trim(),
            Year = request.Year,
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            Status = "Draft"
        };

        db.ExaminationPeriods.Add(period);

        await db.SaveChangesAsync(ct);

        return Ok(period);
    }

    [HttpPut("{id:guid}")]
    [Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Update(Guid id, CreateExaminationPeriodRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Name)) return BadRequest("Examination period name is required.");
        if (request.Year < 2000 || request.Year > 2200) return BadRequest("Enter a valid examination year (2000–2200).");
        if (request.StartDate == default || request.EndDate == default || request.StartDate > request.EndDate)
            return BadRequest("Valid start and end dates are required; start date cannot follow end date.");
        var period = await db.ExaminationPeriods.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (period is null) return NotFound("Examination period was not found.");
        period.Name = request.Name.Trim();
        period.Year = request.Year;
        period.StartDate = request.StartDate;
        period.EndDate = request.EndDate;
        await db.SaveChangesAsync(ct);
        return Ok(period);
    }

    [HttpPatch("{id:guid}/activate")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Activate(
        Guid id,
        CancellationToken ct)
    {
        var period = await db.ExaminationPeriods
            .SingleOrDefaultAsync(x => x.Id == id, ct);

        if (period is null)
        {
            return NotFound(
                "Examination period was not found.");
        }

        if (string.Equals(
            period.Status,
            "Active",
            StringComparison.OrdinalIgnoreCase))
        {
            return Ok(period);
        }

        // Only one examination period should be active.
        var otherActivePeriods =
            await db.ExaminationPeriods
                .Where(x =>
                    x.Id != id &&
                    x.Status == "Active")
                .ToListAsync(ct);

        foreach (var other in otherActivePeriods)
        {
            other.Status = "Closed";
        }

        period.Status = "Active";

        await db.SaveChangesAsync(ct);

        return Ok(period);
    }

    [HttpPatch("{id:guid}/close")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Close(
        Guid id,
        CancellationToken ct)
    {
        var period = await db.ExaminationPeriods
            .SingleOrDefaultAsync(x => x.Id == id, ct);

        if (period is null)
        {
            return NotFound(
                "Examination period was not found.");
        }

        if (string.Equals(
            period.Status,
            "Closed",
            StringComparison.OrdinalIgnoreCase))
        {
            return Ok(period);
        }

        period.Status = "Closed";

        await db.SaveChangesAsync(ct);

        return Ok(period);
    }
}

public sealed class CreateExaminationPeriodRequest
{
    public string Name { get; set; } = string.Empty;

    public int Year { get; set; }

    public DateOnly StartDate { get; set; }

    public DateOnly EndDate { get; set; }
}
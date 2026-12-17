using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json;
using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/candidates")]
[Authorize(Roles = "SuperAdministrator,CentreAdministrator")]
public sealed class CandidatePasswordsController(
    ExamGuruDbContext db, IPasswordHasher<Candidate> passwordHasher) : ControllerBase
{
    [HttpPost("{id:guid}/password")]
    public async Task<IActionResult> ChangePassword(Guid id, ChangeCandidatePasswordRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.NewPassword) || request.NewPassword.Length < 4 || request.NewPassword.Length > 128)
            return BadRequest(new { message = "Password must contain between 4 and 128 characters." });
        if (request.NewPassword != request.ConfirmPassword)
            return BadRequest(new { message = "Passwords do not match." });
        if (string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Length > 1000)
            return BadRequest(new { message = "A reason of at most 1000 characters is required." });
        if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var adminId))
            return Unauthorized();
        var candidate = await db.Candidates.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (candidate is null) return NotFound(new { message = "Candidate was not found." });
        candidate.PasswordHash = passwordHasher.HashPassword(candidate, request.NewPassword);
        candidate.MustChangePassword = request.MustChangePassword;
        candidate.UpdatedAtUtc = DateTime.UtcNow;
        db.AuditLogs.Add(new AuditLog {
            UserId = adminId, Action = "CandidatePasswordChanged", EntityName = "Candidate",
            EntityId = candidate.Id.ToString(), Reason = request.Reason.Trim(),
            NewValueJson = JsonSerializer.Serialize(new { candidate.MustChangePassword }),
            IpAddress = HttpContext.Connection.RemoteIpAddress?.ToString(),
            CorrelationId = HttpContext.TraceIdentifier
        });
        // Hash and audit record are committed together. Never return/log a password or hash.
        await db.SaveChangesAsync(ct);
        return Ok(new { candidate.Id, candidate.MustChangePassword, message = "Candidate password changed successfully." });
    }
}

public sealed class ChangeCandidatePasswordRequest
{
    [Required, StringLength(128, MinimumLength = 4)] public string NewPassword { get; set; } = "";
    [Required, Compare(nameof(NewPassword))] public string ConfirmPassword { get; set; } = "";
    public bool MustChangePassword { get; set; } = true;
    [Required, StringLength(1000)] public string Reason { get; set; } = "";
}

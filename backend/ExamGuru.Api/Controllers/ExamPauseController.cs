using System.Security.Claims;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController, Route("api/exam-pause"), Authorize]
public sealed class ExamPauseController(ExamGuruDbContext db) : ControllerBase
{
    [HttpPost("{kind}/{id:guid}/{actionName}"), Authorize(Roles="SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Change(string kind, Guid id, string actionName, CancellationToken ct)
    {
        if ((kind != "cbt" && kind != "caosce") || (actionName != "pause" && actionName != "resume")) return BadRequest();
        using var gate = await ExamPauseGate.Enter(kind + id, true, ct);
        var pause = actionName == "pause";
        return await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            var now = DateTime.UtcNow;
            if (kind == "cbt")
            {
                var exam = await db.Examinations.FromSqlInterpolated($"SELECT * FROM \"Examinations\" WHERE \"Id\" = {id} FOR UPDATE").SingleOrDefaultAsync(ct);
                if (exam is null) return (IActionResult)NotFound();
                if (exam.Status == (pause ? "Paused" : "Active")) return Ok(new { exam.Status });
                if (exam.Status != (pause ? "Active" : "Paused")) return Conflict("Only active examinations can be paused; only paused examinations can be resumed.");
                var sessions = await db.ExaminationSessions.Where(x => x.ExaminationCandidate.ExaminationId == id && x.Status == (pause ? "InProgress" : "Paused")).ToListAsync(ct);
                var elapsed = now - (exam.PausedAtUtc ?? now);
                foreach (var session in sessions)
                {
                    session.Status = pause ? "Paused" : "InProgress";
                    if (!pause) session.ExpiresAtUtc += elapsed;
                    session.UpdatedAtUtc = now;
                }
                exam.Status = pause ? "Paused" : "Active";
                exam.PausedAtUtc = pause ? now : null;
                exam.UpdatedAtUtc = now;
            }
            else
            {
                var exam = await db.CaosceExaminations.FromSqlInterpolated($"SELECT * FROM \"CaosceExaminations\" WHERE \"Id\" = {id} FOR UPDATE").SingleOrDefaultAsync(ct);
                if (exam is null) return (IActionResult)NotFound();
                if (exam.Status == (pause ? "Paused" : "Active")) return Ok(new { exam.Status });
                if (exam.Status != (pause ? "Active" : "Paused")) return Conflict("Only active examinations can be paused; only paused examinations can be resumed.");
                var sessions = await db.CaosceStationSessions.Where(x => x.CaosceCandidateAllocation.CaosceExaminationId == id && x.Status == (pause ? "InProgress" : "Paused")).ToListAsync(ct);
                var elapsed = now - (exam.PausedAtUtc ?? now);
                foreach (var session in sessions)
                {
                    session.Status = pause ? "Paused" : "InProgress";
                    // CAOSCE deadlines are derived from the station start time.
                    if (!pause && session.StartedAtUtc.HasValue) session.StartedAtUtc += elapsed;
                    session.UpdatedAtUtc = now;
                }
                exam.Status = pause ? "Paused" : "Active";
                exam.PausedAtUtc = pause ? now : null;
                exam.UpdatedAtUtc = now;
            }
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            return (IActionResult)Ok(new { status = pause ? "Paused" : "Active" });
        });
    }

    [HttpGet("{kind}/sessions/{id:guid}")]
    public async Task<IActionResult> Status(string kind, Guid id, CancellationToken ct)
    {
        if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId)) return Unauthorized();
        var admin = User.IsInRole("SuperAdministrator") || User.IsInRole("CentreAdministrator");
        if (kind == "cbt")
        {
            var s = await db.ExaminationSessions.AsNoTracking().Where(x => x.Id == id).Select(x => new { x.Status, x.ExpiresAtUtc, x.ExaminationCandidate.CandidateId, x.ExaminationCandidate.Examination.PausedAtUtc }).SingleOrDefaultAsync(ct);
            if (s is null) return NotFound();
            if (!admin && (!User.IsInRole("Candidate") || s.CandidateId != userId)) return Forbid();
            var paused = s.PausedAtUtc.HasValue;
            return Ok(new { paused, remainingSeconds = Math.Max(0, (s.ExpiresAtUtc - (s.PausedAtUtc ?? DateTime.UtcNow)).TotalSeconds), status = s.Status });
        }
        if (kind == "caosce")
        {
            var s = await db.CaosceStationSessions.AsNoTracking().Where(x => x.Id == id).Select(x => new { x.Status, x.StartedAtUtc, x.ExaminerUserId, x.CaosceStation.DurationMinutes, x.CaosceCandidateAllocation.CandidateId, x.CaosceCandidateAllocation.CaosceExamination.PausedAtUtc }).SingleOrDefaultAsync(ct);
            if (s is null) return NotFound();
            if (!admin && !(User.IsInRole("Candidate") && s.CandidateId == userId) && !(User.IsInRole("Examiner") && s.ExaminerUserId == userId)) return Forbid();
            return Ok(new { paused = s.PausedAtUtc.HasValue, remainingSeconds = s.StartedAtUtc.HasValue ? Math.Max(0, (s.StartedAtUtc.Value.AddMinutes(s.DurationMinutes) - (s.PausedAtUtc ?? DateTime.UtcNow)).TotalSeconds) : 0, status = s.Status });
        }
        return BadRequest();
    }
}

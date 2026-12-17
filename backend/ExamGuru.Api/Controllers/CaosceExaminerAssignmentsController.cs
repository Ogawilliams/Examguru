using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/caosce-examiner-assignments")]
[Authorize]
public sealed class CaosceExaminerAssignmentsController(
    ExamGuruDbContext db) : ControllerBase
{
    // =========================================================
    // GET ASSIGNMENTS FOR A STATION
    //
    // GET /api/caosce-examiner-assignments?stationId={id}
    // =========================================================

    [HttpGet]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Examiner")]
    public async Task<IActionResult> GetAll(
        [FromQuery] Guid stationId,
        CancellationToken ct)
    {
        var stationExists =
            await db.CaosceStations
                .AsNoTracking()
                .AnyAsync(
                    x => x.Id == stationId,
                    ct);

        if (!stationExists)
        {
            return NotFound(
                "CAOSCE station was not found.");
        }

        var assignments =
            await db.CaosceExaminerAssignments
                .AsNoTracking()
                .Where(x =>
                    x.CaosceStationId ==
                    stationId)
                .OrderBy(x =>
                    x.ExaminerUser.FullName)
                .Select(x => new
                {
                    x.Id,

                    x.CaosceStationId,

                    StationNumber =
                        x.CaosceStation.StationNumber,

                    StationCode =
                        x.CaosceStation.StationCode,

                    StationName =
                        x.CaosceStation.Name,

                    x.ExaminerUserId,

                    ExaminerName =
                        x.ExaminerUser.FullName,

                    ExaminerUsername =
                        x.ExaminerUser.Username,

                    x.IsActive,

                    x.CreatedAtUtc,

                    x.UpdatedAtUtc
                })
                .ToListAsync(ct);

        return Ok(assignments);
    }

    // =========================================================
    // GET AVAILABLE EXAMINERS
    //
    // GET /api/caosce-examiner-assignments/available/{stationId}
    // =========================================================

    [HttpGet("available/{stationId:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> GetAvailableExaminers(
        Guid stationId,
        CancellationToken ct)
    {
        var station =
            await db.CaosceStations
                .AsNoTracking()
                .Include(x =>
                    x.CaosceExamination)
                .SingleOrDefaultAsync(
                    x => x.Id == stationId,
                    ct);

        if (station is null)
        {
            return NotFound(
                "CAOSCE station was not found.");
        }

        if (!string.Equals(
                station.StationType,
                "Procedure",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Examiners can only be assigned to Procedure stations.");
        }

        var assignedExaminerIds =
            db.CaosceExaminerAssignments
                .AsNoTracking()
                .Where(x =>
                    x.CaosceStationId ==
                        stationId &&
                    x.IsActive)
                .Select(x =>
                    x.ExaminerUserId);

        var examiners =
            await db.Users
                .AsNoTracking()
                .Where(x =>
                    x.IsActive &&
                    x.UserRoles.Any(ur =>
                        ur.Role.Name ==
                        "Examiner") &&
                    !assignedExaminerIds.Contains(
                        x.Id))
                .OrderBy(x =>
                    x.FullName)
                .Select(x => new
                {
                    x.Id,

                    x.FullName,

                    x.Username,

                    x.Email,

                    x.PhoneNumber,

                    x.IsActive
                })
                .ToListAsync(ct);

        return Ok(examiners);
    }

    // =========================================================
    // ASSIGN EXAMINER
    //
    // POST /api/caosce-examiner-assignments
    // =========================================================

    [HttpPost]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Assign(
        CreateCaosceExaminerAssignmentRequest request,
        CancellationToken ct)
    {
        var station =
            await db.CaosceStations
                .Include(x =>
                    x.CaosceExamination)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        request.CaosceStationId,
                    ct);

        if (station is null)
        {
            return NotFound(
                "CAOSCE station was not found.");
        }

        if (!string.Equals(
                station.StationType,
                "Procedure",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Examiners can only be assigned to Procedure stations.");
        }

        if (string.Equals(
                station.CaosceExamination.Status,
                "Closed",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Examiners cannot be assigned to a closed CAOSCE examination.");
        }

        var examiner =
            await db.Users
                .AsNoTracking()
                .Where(x =>
                    x.Id ==
                    request.ExaminerUserId)
                .Select(x => new
                {
                    x.Id,

                    x.FullName,

                    x.Username,

                    x.IsActive,

                    IsExaminer =
                        x.UserRoles.Any(ur =>
                            ur.Role.Name ==
                            "Examiner")
                })
                .SingleOrDefaultAsync(ct);

        if (examiner is null)
        {
            return NotFound(
                "Examiner user was not found.");
        }

        if (!examiner.IsActive)
        {
            return Conflict(
                "The selected examiner account is inactive.");
        }

        if (!examiner.IsExaminer)
        {
            return Conflict(
                "The selected user does not have the Examiner role.");
        }

        var existingAssignment =
            await db.CaosceExaminerAssignments
                .SingleOrDefaultAsync(
                    x =>
                        x.CaosceStationId ==
                            station.Id &&
                        x.ExaminerUserId ==
                            examiner.Id,
                    ct);

        if (existingAssignment is not null)
        {
            if (existingAssignment.IsActive)
            {
                return Conflict(
                    "This examiner is already assigned to the station.");
            }

            existingAssignment.IsActive =
                true;

            existingAssignment.UpdatedAtUtc =
                DateTime.UtcNow;

            await db.SaveChangesAsync(ct);

            return Ok(new
            {
                existingAssignment.Id,

                existingAssignment
                    .CaosceStationId,

                existingAssignment
                    .ExaminerUserId,

                ExaminerName =
                    examiner.FullName,

                ExaminerUsername =
                    examiner.Username,

                existingAssignment.IsActive,

                Message =
                    "Examiner assignment reactivated successfully."
            });
        }

        var assignment =
            new ExamGuru.Domain.Entities
                .CaosceExaminerAssignment
            {
                CaosceStationId =
                    station.Id,

                ExaminerUserId =
                    examiner.Id,

                IsActive =
                    true
            };

        db.CaosceExaminerAssignments.Add(
            assignment);

        await db.SaveChangesAsync(ct);

        return CreatedAtAction(
            nameof(GetAll),
            new
            {
                stationId =
                    station.Id
            },
            new
            {
                assignment.Id,

                assignment.CaosceStationId,

                assignment.ExaminerUserId,

                ExaminerName =
                    examiner.FullName,

                ExaminerUsername =
                    examiner.Username,

                assignment.IsActive,

                Message =
                    "Examiner assigned to CAOSCE Procedure station successfully."
            });
    }

    // =========================================================
    // CHANGE ASSIGNMENT STATUS
    //
    // PATCH /api/caosce-examiner-assignments/{id}/status
    // =========================================================

    [HttpPatch("{id:guid}/status")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> ChangeStatus(
        Guid id,
        ChangeCaosceExaminerAssignmentStatusRequest request,
        CancellationToken ct)
    {
        var assignment =
            await db.CaosceExaminerAssignments
                .Include(x =>
                    x.CaosceStation)
                    .ThenInclude(x =>
                        x.CaosceExamination)
                .Include(x =>
                    x.ExaminerUser)
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (assignment is null)
        {
            return NotFound(
                "CAOSCE examiner assignment was not found.");
        }

        if (string.Equals(
                assignment.CaosceStation
                    .CaosceExamination.Status,
                "Closed",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Examiner assignments cannot be changed after the CAOSCE examination has been closed.");
        }

        if (request.IsActive &&
            !assignment.ExaminerUser.IsActive)
        {
            return Conflict(
                "An inactive examiner account cannot be assigned to a CAOSCE station.");
        }

        assignment.IsActive =
            request.IsActive;

        assignment.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            assignment.Id,

            assignment.CaosceStationId,

            assignment.ExaminerUserId,

            ExaminerName =
                assignment.ExaminerUser
                    .FullName,

            assignment.IsActive,

            assignment.UpdatedAtUtc,

            Message =
                request.IsActive
                    ? "Examiner assignment activated successfully."
                    : "Examiner assignment deactivated successfully."
        });
    }

    // =========================================================
    // DELETE ASSIGNMENT
    //
    // DELETE /api/caosce-examiner-assignments/{id}
    //
    // Only allowed if the examiner has not yet scored a
    // candidate session in the station.
    // =========================================================

    [HttpDelete("{id:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Delete(
        Guid id,
        CancellationToken ct)
    {
        var assignment =
            await db.CaosceExaminerAssignments
                .Include(x =>
                    x.CaosceStation)
                    .ThenInclude(x =>
                        x.CaosceExamination)
                .Include(x =>
                    x.ExaminerUser)
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (assignment is null)
        {
            return NotFound(
                "CAOSCE examiner assignment was not found.");
        }

        if (string.Equals(
                assignment.CaosceStation
                    .CaosceExamination.Status,
                "Closed",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Examiner assignments cannot be deleted after the CAOSCE examination has been closed.");
        }

        var examinerHasMarkedSession =
            await db.CaosceStationSessions
                .AnyAsync(
                    x =>
                        x.CaosceStationId ==
                            assignment
                                .CaosceStationId &&
                        x.ExaminerUserId ==
                            assignment
                                .ExaminerUserId &&
                        x.Status ==
                            "Completed",
                    ct);

        if (examinerHasMarkedSession)
        {
            return Conflict(
                "This examiner assignment cannot be deleted because the examiner has already completed scoring for one or more candidate sessions. Deactivate the assignment instead.");
        }

        db.CaosceExaminerAssignments.Remove(
            assignment);

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            assignment.Id,

            ExaminerName =
                assignment.ExaminerUser
                    .FullName,

            Message =
                "CAOSCE examiner assignment deleted successfully."
        });
    }
}

// =============================================================
// REQUEST MODELS
// =============================================================

public sealed class CreateCaosceExaminerAssignmentRequest
{
    public Guid CaosceStationId { get; set; }

    public Guid ExaminerUserId { get; set; }
}

public sealed class ChangeCaosceExaminerAssignmentStatusRequest
{
    public bool IsActive { get; set; }
}
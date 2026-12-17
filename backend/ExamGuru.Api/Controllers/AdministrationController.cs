using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/administration")]
[Authorize(Roles = "SuperAdministrator")]
public sealed class AdministrationController(
    ExamGuruDbContext db,
    IPasswordHasher<User> passwordHasher)
    : ControllerBase
{
    // =========================================================
    // GET ADMINISTRATIVE USERS
    // GET /api/administration/users
    // =========================================================

    [HttpGet("users")]
    public async Task<IActionResult> GetUsers(
        CancellationToken ct)
    {
        var users = await db.Users
            .AsNoTracking()
            .Include(x => x.UserRoles)
            .ThenInclude(x => x.Role)
            .OrderBy(x => x.FullName)
            .Select(x => new
            {
                x.Id,
                x.FullName,
                x.Username,
                x.Email,
                x.PhoneNumber,
                x.IsActive,
                x.MustChangePassword,
                x.LastLoginAtUtc,

                Roles = x.UserRoles
                    .Select(ur => ur.Role.Name)
                    .OrderBy(name => name)
                    .ToArray()
            })
            .ToListAsync(ct);

        return Ok(users);
    }

    // =========================================================
    // GET AVAILABLE ROLES
    // GET /api/administration/roles
    // =========================================================

    [HttpGet("roles")]
    public async Task<IActionResult> GetRoles(
        CancellationToken ct)
    {
        var roles = await db.Roles
            .AsNoTracking()
            .OrderBy(x => x.Name)
            .Select(x => new
            {
                x.Id,
                x.Name,
                x.Description
            })
            .ToListAsync(ct);

        return Ok(roles);
    }

    // =========================================================
    // CREATE ADMINISTRATIVE USER
    // POST /api/administration/users
    // =========================================================

    [HttpPost("users")]
    public async Task<IActionResult> CreateUser(
        CreateAdministrativeUserRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(
                request.FullName))
        {
            return BadRequest(
                "Full name is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.Username))
        {
            return BadRequest(
                "Username is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.Password))
        {
            return BadRequest(
                "Initial password is required.");
        }

        if (request.Password.Length < 8)
        {
            return BadRequest(
                "Password must contain at least 8 characters.");
        }

        if (request.RoleIds is null ||
            request.RoleIds.Count == 0)
        {
            return BadRequest(
                "Select at least one role.");
        }

        // -----------------------------------------------------
        // NORMALIZE USERNAME
        // -----------------------------------------------------

        var username =
            request.Username
                .Trim()
                .ToLowerInvariant();

        var usernameExists =
            await db.Users.AnyAsync(
                x => x.Username == username,
                ct);

        if (usernameExists)
        {
            return Conflict(
                "An administrative user with this username already exists.");
        }

        // -----------------------------------------------------
        // VALIDATE ROLES
        // -----------------------------------------------------

        var requestedRoleIds =
            request.RoleIds
                .Distinct()
                .ToArray();

        var roles = await db.Roles
            .Where(x =>
                requestedRoleIds.Contains(
                    x.Id))
            .ToListAsync(ct);

        if (roles.Count !=
            requestedRoleIds.Length)
        {
            return BadRequest(
                "One or more selected roles do not exist.");
        }

        // -----------------------------------------------------
        // CREATE USER
        // -----------------------------------------------------

        var user = new User(
            request.FullName,
            username,
            "TemporaryPasswordHash");

        var passwordHash =
            passwordHasher.HashPassword(
                user,
                request.Password);

        user.SetPasswordHash(
            passwordHash,
            requirePasswordChange: true);

        db.Users.Add(user);

        // -----------------------------------------------------
        // ASSIGN ROLES
        // -----------------------------------------------------

        foreach (var role in roles)
        {
            user.UserRoles.Add(
                new UserRole
                {
                    UserId = user.Id,
                    User = user,
                    RoleId = role.Id,
                    Role = role
                });
        }

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            user.Id,
            user.FullName,
            user.Username,
            user.IsActive,
            user.MustChangePassword,

            Roles = roles
                .Select(x => x.Name)
                .OrderBy(x => x)
                .ToArray()
        });
    }

    // =========================================================
    // CHANGE USER STATUS
    // PATCH /api/administration/users/{id}/status
    // =========================================================

    [HttpPatch("users/{id:guid}/status")]
    public async Task<IActionResult> ChangeUserStatus(
        Guid id,
        ChangeAdministrativeUserStatusRequest request,
        CancellationToken ct)
    {
        var user = await db.Users
            .SingleOrDefaultAsync(
                x => x.Id == id,
                ct);

        if (user is null)
        {
            return NotFound(
                "Administrative user was not found.");
        }

        // -----------------------------------------------------
        // PREVENT SELF-DEACTIVATION
        // -----------------------------------------------------

        var currentUserId =
            User.FindFirst(
                System.Security.Claims
                    .ClaimTypes.NameIdentifier)
                ?.Value;

        if (request.IsActive == false &&
            currentUserId == id.ToString())
        {
            return BadRequest(
                "You cannot deactivate your own administrative account.");
        }

        if (request.IsActive)
        {
            user.Activate();
        }
        else
        {
            user.Deactivate();
        }

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            user.Id,
            user.FullName,
            user.Username,
            user.IsActive
        });
    }

    // =========================================================
    // CHANGE USER ROLES
    // PUT /api/administration/users/{id}/roles
    // =========================================================

    [HttpPut("users/{id:guid}/roles")]
    public async Task<IActionResult> ChangeUserRoles(
        Guid id,
        ChangeAdministrativeUserRolesRequest request,
        CancellationToken ct)
    {
        if (request.RoleIds is null ||
            request.RoleIds.Count == 0)
        {
            return BadRequest(
                "Select at least one role.");
        }

        var user = await db.Users
            .Include(x => x.UserRoles)
            .ThenInclude(x => x.Role)
            .SingleOrDefaultAsync(
                x => x.Id == id,
                ct);

        if (user is null)
        {
            return NotFound(
                "Administrative user was not found.");
        }

        var roleIds =
            request.RoleIds
                .Distinct()
                .ToArray();

        var roles = await db.Roles
            .Where(x =>
                roleIds.Contains(x.Id))
            .ToListAsync(ct);

        if (roles.Count != roleIds.Length)
        {
            return BadRequest(
                "One or more selected roles do not exist.");
        }

        // -----------------------------------------------------
        // REMOVE CURRENT ROLE LINKS
        // -----------------------------------------------------

        db.Set<UserRole>()
            .RemoveRange(
                user.UserRoles);

        // -----------------------------------------------------
        // ADD NEW ROLE LINKS
        // -----------------------------------------------------

        foreach (var role in roles)
        {
            user.UserRoles.Add(
                new UserRole
                {
                    UserId = user.Id,
                    User = user,
                    RoleId = role.Id,
                    Role = role
                });
        }

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            user.Id,
            user.FullName,
            user.Username,

            Roles = roles
                .Select(x => x.Name)
                .OrderBy(x => x)
                .ToArray()
        });
    }

    // =========================================================
    // RESET ADMINISTRATIVE PASSWORD
    // PATCH /api/administration/users/{id}/password
    // =========================================================

    [HttpPatch("users/{id:guid}/password")]
    public async Task<IActionResult> ResetPassword(
        Guid id,
        ResetAdministrativePasswordRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(
                request.Password))
        {
            return BadRequest(
                "New password is required.");
        }

        if (request.Password.Length < 8)
        {
            return BadRequest(
                "Password must contain at least 8 characters.");
        }

        var user = await db.Users
            .SingleOrDefaultAsync(
                x => x.Id == id,
                ct);

        if (user is null)
        {
            return NotFound(
                "Administrative user was not found.");
        }

        var passwordHash =
            passwordHasher.HashPassword(
                user,
                request.Password);

        user.SetPasswordHash(
            passwordHash,
            requirePasswordChange: true);

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            message =
                "Administrative password reset successfully.",

            user.Id,
            user.MustChangePassword
        });
    }
}

// =============================================================
// REQUEST MODELS
// =============================================================

public sealed class CreateAdministrativeUserRequest
{
    public string FullName { get; set; }
        = string.Empty;

    public string Username { get; set; }
        = string.Empty;

    public string Password { get; set; }
        = string.Empty;

    public List<Guid> RoleIds { get; set; }
        = [];
}

public sealed class ChangeAdministrativeUserStatusRequest
{
    public bool IsActive { get; set; }
}

public sealed class ChangeAdministrativeUserRolesRequest
{
    public List<Guid> RoleIds { get; set; }
        = [];
}

public sealed class ResetAdministrativePasswordRequest
{
    public string Password { get; set; }
        = string.Empty;
}
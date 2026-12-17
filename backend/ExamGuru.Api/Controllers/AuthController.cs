using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using ExamGuru.Api.Models;
using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(
    ExamGuruDbContext db,
    IPasswordHasher<User> userHasher,
    IPasswordHasher<Candidate> candidateHasher,
    IConfiguration config) : ControllerBase
{
    // =========================================================
    // STAFF / ADMIN LOGIN
    //
    // POST /api/auth/login
    // =========================================================

    [HttpPost("login")]
    public async Task<IActionResult> Login(
        LoginRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Username) ||
            string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest(new
            {
                message =
                    "Username and password are required."
            });
        }

        var username =
            request.Username
                .Trim()
                .ToLowerInvariant();

        var user =
            await db.Users
                .Include(x => x.UserRoles)
                    .ThenInclude(x => x.Role)
                .SingleOrDefaultAsync(
                    x => x.Username == username,
                    cancellationToken);

        if (user is null ||
            !user.IsActive ||
            string.IsNullOrWhiteSpace(user.PasswordHash))
        {
            return Unauthorized(new
            {
                message =
                    "Invalid username or password."
            });
        }

        var passwordResult =
            userHasher.VerifyHashedPassword(
                user,
                user.PasswordHash,
                request.Password);

        if (passwordResult ==
            PasswordVerificationResult.Failed)
        {
            return Unauthorized(new
            {
                message =
                    "Invalid username or password."
            });
        }

        if (passwordResult ==
            PasswordVerificationResult.SuccessRehashNeeded)
        {
            var newHash =
                userHasher.HashPassword(
                    user,
                    request.Password);

            user.SetPasswordHash(
                newHash,
                user.MustChangePassword);
        }

        user.RecordLogin();

        await db.SaveChangesAsync(
            cancellationToken);

        var roles =
            user.UserRoles
                .Select(x => x.Role.Name)
                .Where(x =>
                    !string.IsNullOrWhiteSpace(x))
                .Distinct()
                .ToArray();

        var claims =
            CreateStaffClaims(
                user,
                roles,
                portal: "Admin");

        var token =
            CreateToken(claims);

        return Ok(new
        {
            accessToken =
                new JwtSecurityTokenHandler()
                    .WriteToken(token),

            expiresAtUtc =
                token.ValidTo,

            portal =
                "Admin",

            user = new
            {
                user.Id,
                user.FullName,
                user.Username,
                roles,
                user.MustChangePassword
            }
        });
    }

    // =========================================================
    // EXAMINER PORTAL LOGIN
    //
    // POST /api/auth/examiner-login
    //
    // Allowed:
    // - Examiner
    // - SuperAdministrator
    // - CentreAdministrator
    // =========================================================

    [HttpPost("examiner-login")]
    public async Task<IActionResult> ExaminerLogin(
        LoginRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Username) ||
            string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest(new
            {
                message =
                    "Username and password are required."
            });
        }

        var username =
            request.Username
                .Trim()
                .ToLowerInvariant();

        var user =
            await db.Users
                .Include(x => x.UserRoles)
                    .ThenInclude(x => x.Role)
                .SingleOrDefaultAsync(
                    x => x.Username == username,
                    cancellationToken);

        if (user is null ||
            !user.IsActive ||
            string.IsNullOrWhiteSpace(user.PasswordHash))
        {
            return Unauthorized(new
            {
                message =
                    "Invalid username or password."
            });
        }

        var passwordResult =
            userHasher.VerifyHashedPassword(
                user,
                user.PasswordHash,
                request.Password);

        if (passwordResult ==
            PasswordVerificationResult.Failed)
        {
            return Unauthorized(new
            {
                message =
                    "Invalid username or password."
            });
        }

        var roles =
            user.UserRoles
                .Select(x => x.Role.Name)
                .Where(x =>
                    !string.IsNullOrWhiteSpace(x))
                .Distinct()
                .ToArray();

        var hasExaminerPortalAccess =
            roles.Contains(
                "Examiner",
                StringComparer.OrdinalIgnoreCase)
            ||
            roles.Contains(
                "SuperAdministrator",
                StringComparer.OrdinalIgnoreCase)
            ||
            roles.Contains(
                "CentreAdministrator",
                StringComparer.OrdinalIgnoreCase);

        if (!hasExaminerPortalAccess)
        {
            return StatusCode(
                StatusCodes.Status403Forbidden,
                new
                {
                    message =
                        "This account does not have permission to use the CAOSCE Examiner Portal."
                });
        }

        if (passwordResult ==
            PasswordVerificationResult.SuccessRehashNeeded)
        {
            var newHash =
                userHasher.HashPassword(
                    user,
                    request.Password);

            user.SetPasswordHash(
                newHash,
                user.MustChangePassword);
        }

        user.RecordLogin();

        await db.SaveChangesAsync(
            cancellationToken);

        var claims =
            CreateStaffClaims(
                user,
                roles,
                portal: "Examiner");

        var token =
            CreateToken(claims);

        return Ok(new
        {
            accessToken =
                new JwtSecurityTokenHandler()
                    .WriteToken(token),

            expiresAtUtc =
                token.ValidTo,

            portal =
                "Examiner",

            user = new
            {
                user.Id,
                user.FullName,
                user.Username,
                roles,
                user.MustChangePassword
            }
        });
    }

    // =========================================================
    // CANDIDATE LOGIN
    //
    // POST /api/auth/candidate-login
    // =========================================================

    [HttpPost("candidate-login")]
    public async Task<IActionResult> CandidateLogin(
        CandidateLoginRequest request,
        CancellationToken cancellationToken,
        [FromServices] IWebHostEnvironment environment)
    {
        // Read the same persisted server setting as the branding editor.
        // Missing settings retain password authentication; read failures do not bypass it.
        var settings = await new BrandingController(environment) { ControllerContext = ControllerContext }.Get(cancellationToken);
        var passwordRequired = settings.Value?.CandidatePasswordRequired ?? true;
        if (string.IsNullOrWhiteSpace(request.ExaminationNumber) ||
            (passwordRequired && string.IsNullOrWhiteSpace(request.Password)))
            return BadRequest(new { message = passwordRequired ? "Examination number and password are required." : "Examination number is required." });

        var examinationNumber =
            request.ExaminationNumber
                .Trim()
                .ToUpperInvariant();

        var candidate =
            await db.Candidates
                .SingleOrDefaultAsync(
                    x =>
                        x.ExaminationNumber ==
                        examinationNumber,
                    cancellationToken);

        if (candidate is null ||
            !string.Equals(
                candidate.Status,
                "Active",
                StringComparison.OrdinalIgnoreCase) ||
            (passwordRequired && string.IsNullOrWhiteSpace(
                candidate.PasswordHash)))
        {
            return Unauthorized(new
            {
                message =
                    "Invalid examination number or password."
            });
        }

        if (passwordRequired)
        {
        var passwordResult =
            candidateHasher.VerifyHashedPassword(
                candidate,
                candidate.PasswordHash,
                request.Password);

        if (passwordResult ==
            PasswordVerificationResult.Failed)
        {
            return Unauthorized(new
            {
                message =
                    "Invalid examination number or password."
            });
        }

        if (passwordResult ==
            PasswordVerificationResult.SuccessRehashNeeded)
        {
            candidate.PasswordHash =
                candidateHasher.HashPassword(
                    candidate,
                    request.Password);

            candidate.UpdatedAtUtc =
                DateTime.UtcNow;

            await db.SaveChangesAsync(
                cancellationToken);
        }

        }

        var claims =
            new List<Claim>
            {
                new(
                    JwtRegisteredClaimNames.Sub,
                    candidate.Id.ToString()),

                new(
                    ClaimTypes.NameIdentifier,
                    candidate.Id.ToString()),

                new(
                    ClaimTypes.Name,
                    candidate.ExaminationNumber),

                new(
                    ClaimTypes.Role,
                    "Candidate"),

                new(
                    "candidateId",
                    candidate.Id.ToString()),

                new(
                    "examinationNumber",
                    candidate.ExaminationNumber),

                new(
                    "portal",
                    "Candidate")
            };

        var token =
            CreateToken(claims);

        return Ok(new
        {
            accessToken =
                new JwtSecurityTokenHandler()
                    .WriteToken(token),

            expiresAtUtc =
                token.ValidTo,

            portal =
                "Candidate",

            candidate = new
            {
                candidate.Id,
                candidate.ExaminationNumber,
                candidate.RegistrationNumber,
                candidate.FirstName,
                candidate.MiddleName,
                candidate.LastName,
                MustChangePassword = passwordRequired && candidate.MustChangePassword
            }
        });
    }

    // =========================================================
    // CANDIDATE CHANGE PASSWORD
    //
    // POST /api/auth/candidate-change-password
    // =========================================================

    [HttpPost("candidate-change-password")]
    [Authorize(Roles = "Candidate")]
    public async Task<IActionResult> CandidateChangePassword(
        CandidateChangePasswordRequest request,
        CancellationToken cancellationToken)
    {
        var candidateIdValue =
            User.FindFirstValue("candidateId")
            ??
            User.FindFirstValue(
                ClaimTypes.NameIdentifier)
            ??
            User.FindFirstValue(
                JwtRegisteredClaimNames.Sub)
            ??
            User.FindFirstValue("sub");

        if (!Guid.TryParse(
                candidateIdValue,
                out var candidateId))
        {
            return Unauthorized(new
            {
                message =
                    "Candidate identity could not be determined."
            });
        }

        if (string.IsNullOrWhiteSpace(
                request.CurrentPassword))
        {
            return BadRequest(new
            {
                message =
                    "Current password is required."
            });
        }

        if (string.IsNullOrWhiteSpace(
                request.NewPassword))
        {
            return BadRequest(new
            {
                message =
                    "New password is required."
            });
        }

        if (request.NewPassword.Length < 4)
        {
            return BadRequest(new
            {
                message =
                    "New password must contain at least 4 characters."
            });
        }

        if (!string.Equals(
                request.NewPassword,
                request.ConfirmPassword,
                StringComparison.Ordinal))
        {
            return BadRequest(new
            {
                message =
                    "New password and confirmation password do not match."
            });
        }

        if (string.Equals(
                request.CurrentPassword,
                request.NewPassword,
                StringComparison.Ordinal))
        {
            return BadRequest(new
            {
                message =
                    "New password must be different from the current password."
            });
        }

        var candidate =
            await db.Candidates
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == candidateId,
                    cancellationToken);

        if (candidate is null)
        {
            return NotFound(new
            {
                message =
                    "Candidate account was not found."
            });
        }

        if (!string.Equals(
                candidate.Status,
                "Active",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(new
            {
                message =
                    "This candidate account is not active."
            });
        }

        if (string.IsNullOrWhiteSpace(
                candidate.PasswordHash))
        {
            return Conflict(new
            {
                message =
                    "This candidate account does not have a valid password configured."
            });
        }

        var verificationResult =
            candidateHasher.VerifyHashedPassword(
                candidate,
                candidate.PasswordHash,
                request.CurrentPassword);

        if (verificationResult ==
            PasswordVerificationResult.Failed)
        {
            return BadRequest(new
            {
                message =
                    "The current password is incorrect."
            });
        }

        var samePasswordResult =
            candidateHasher.VerifyHashedPassword(
                candidate,
                candidate.PasswordHash,
                request.NewPassword);

        if (samePasswordResult !=
            PasswordVerificationResult.Failed)
        {
            return BadRequest(new
            {
                message =
                    "New password must be different from the current password."
            });
        }

        candidate.PasswordHash =
            candidateHasher.HashPassword(
                candidate,
                request.NewPassword);

        candidate.MustChangePassword =
            false;

        candidate.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(
            cancellationToken);

        return Ok(new
        {
            candidate.Id,
            candidate.ExaminationNumber,
            candidate.MustChangePassword,

            message =
                "Password changed successfully."
        });
    }

    // =========================================================
    // CREATE STAFF JWT CLAIMS
    // =========================================================

    private static List<Claim> CreateStaffClaims(
        User user,
        IEnumerable<string> roles,
        string portal)
    {
        var claims =
            new List<Claim>
            {
                new(
                    JwtRegisteredClaimNames.Sub,
                    user.Id.ToString()),

                new(
                    ClaimTypes.NameIdentifier,
                    user.Id.ToString()),

                new(
                    ClaimTypes.Name,
                    user.Username),

                new(
                    "fullName",
                    user.FullName),

                new(
                    "portal",
                    portal)
            };

        claims.AddRange(
            roles.Select(
                role =>
                    new Claim(
                        ClaimTypes.Role,
                        role)));

        return claims;
    }

    // =========================================================
    // JWT TOKEN CREATION
    // =========================================================

    private JwtSecurityToken CreateToken(
        IEnumerable<Claim> claims)
    {
        var signingKey =
            config["Jwt:SigningKey"]
            ??
            throw new InvalidOperationException(
                "Jwt:SigningKey was not configured.");

        var issuer =
            config["Jwt:Issuer"]
            ??
            throw new InvalidOperationException(
                "Jwt:Issuer was not configured.");

        var audience =
            config["Jwt:Audience"]
            ??
            throw new InvalidOperationException(
                "Jwt:Audience was not configured.");

        var key =
            new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(
                    signingKey));

        var now =
            DateTime.UtcNow;

        return new JwtSecurityToken(
            issuer,
            audience,
            claims,
            notBefore: now,
            expires: now.AddHours(12),
            signingCredentials:
                new SigningCredentials(
                    key,
                    SecurityAlgorithms.HmacSha256));
    }
}

// =============================================================
// CANDIDATE LOGIN REQUEST
// =============================================================

public sealed class CandidateLoginRequest
{
    public string ExaminationNumber { get; set; }
        = string.Empty;

    public string Password { get; set; }
        = string.Empty;
}

// =============================================================
// CANDIDATE CHANGE PASSWORD REQUEST
// =============================================================

public sealed class CandidateChangePasswordRequest
{
    public string CurrentPassword { get; set; }
        = string.Empty;

    public string NewPassword { get; set; }
        = string.Empty;

    public string ConfirmPassword { get; set; }
        = string.Empty;
}
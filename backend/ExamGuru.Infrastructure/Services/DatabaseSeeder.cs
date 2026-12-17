using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using ExamGuru.Infrastructure.Security;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Infrastructure.Services;

public sealed class DatabaseSeeder(
    ExamGuruDbContext db,
    IPasswordHasher<User> passwordHasher,
    IConfiguration configuration)
{
    public async Task SeedAsync(
        CancellationToken cancellationToken = default)
    {
        // Apply any outstanding database migrations.
        await db.Database.MigrateAsync(cancellationToken);

        var roleNames = new[]
        {
            SystemRoles.SuperAdministrator,
            SystemRoles.CentreAdministrator,
            SystemRoles.RegistrationOfficer,
            SystemRoles.EligibilityOfficer,
            SystemRoles.QuestionManager,
            SystemRoles.Invigilator,
            SystemRoles.Examiner,
            SystemRoles.Moderator,
            SystemRoles.Auditor
        };

        // Create roles only when they do not already exist.
        foreach (var roleName in roleNames)
        {
            var roleExists = await db.Roles.AnyAsync(
                role => role.Name == roleName,
                cancellationToken);

            if (!roleExists)
            {
                db.Roles.Add(new Role(roleName));
            }
        }

        await db.SaveChangesAsync(cancellationToken);

        const string username = "admin";
        var initialPassword = configuration["Admin:InitialPassword"];

        var administratorExists = await db.Users.AnyAsync(
            user => user.Username == username,
            cancellationToken);

        if (administratorExists)
        {
            return;
        }

        if (string.IsNullOrWhiteSpace(initialPassword) || initialPassword.Length < 12)
        {
            throw new InvalidOperationException(
                "Set Admin__InitialPassword to a unique password of at least 12 characters before the first startup.");
        }

        var administrator = new User(
            fullName: "ExamGuru System Administrator",
            username: username,
            passwordHash: "temporary-password-hash");

        var passwordHash = passwordHasher.HashPassword(
            administrator,
            initialPassword);

        typeof(User)
            .GetProperty(nameof(User.PasswordHash))!
            .SetValue(administrator, passwordHash);

        var superAdministratorRole = await db.Roles.SingleAsync(
            role => role.Name == SystemRoles.SuperAdministrator,
            cancellationToken);

        db.Users.Add(administrator);

        db.UserRoles.Add(new UserRole
        {
            User = administrator,
            Role = superAdministratorRole
        });

        await db.SaveChangesAsync(cancellationToken);
    }
}

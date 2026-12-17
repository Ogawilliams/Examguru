using ExamGuru.Api.Controllers;
using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Tests;

public class CandidatePasswordTests
{
    private static CandidatePasswordsController Create() => new(
        new ExamGuruDbContext(new DbContextOptionsBuilder<ExamGuruDbContext>().Options),
        new PasswordHasher<Candidate>());

    [Theory]
    [InlineData("short", "short", "reason")]
    [InlineData("abcdefgh", "different", "reason")]
    [InlineData("abcdefgh", "abcdefgh", "  ")]
    [InlineData("        ", "        ", "reason")]
    public async Task InvalidInputDoesNotAccessDatabase(string password, string confirm, string reason)
    {
        var result = await Create().ChangePassword(Guid.NewGuid(), new() {
            NewPassword = password, ConfirmPassword = confirm, Reason = reason
        }, default);
        Assert.IsType<BadRequestObjectResult>(result);
    }

    [Fact]
    public async Task OversizedPasswordIsRejected()
    {
        var password = new string('a', 129);
        Assert.IsType<BadRequestObjectResult>(await Create().ChangePassword(Guid.NewGuid(), new() {
            NewPassword = password, ConfirmPassword = password, Reason = "reason"
        }, default));
    }

    [Fact]
    public void OnlyAdministratorsCanChangeCandidatePasswords()
    {
        var auth = Assert.Single(typeof(CandidatePasswordsController).GetCustomAttributes(typeof(AuthorizeAttribute), true).Cast<AuthorizeAttribute>());
        Assert.Equal("SuperAdministrator,CentreAdministrator", auth.Roles);
        Assert.Empty(typeof(CandidatePasswordsController).GetCustomAttributes(typeof(AllowAnonymousAttribute), true));
        var method = typeof(CandidatePasswordsController).GetMethod("ChangePassword")!;
        Assert.Empty(method.GetCustomAttributes(typeof(AllowAnonymousAttribute), true));
        Assert.Equal("{id:guid}/password", Assert.Single(method.GetCustomAttributes(typeof(HttpPostAttribute), true).Cast<HttpPostAttribute>()).Template);
    }
}

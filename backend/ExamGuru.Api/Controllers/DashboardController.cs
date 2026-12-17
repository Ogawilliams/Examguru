using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/dashboard")]
[Authorize]
public sealed class DashboardController(ExamGuruDbContext db) : ControllerBase
{
    [HttpGet("summary")]
    public async Task<IActionResult> Summary(CancellationToken cancellationToken) => Ok(new
    {
        candidates = await db.Candidates.CountAsync(cancellationToken),
        institutions = await db.Institutions.CountAsync(cancellationToken),
        programmes = await db.Programmes.CountAsync(cancellationToken),
        subjects = await db.Subjects.CountAsync(cancellationToken)
    });
}

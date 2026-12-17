using ExamGuru.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

internal static class CaosceResultCalculation
{
    public static async Task Update(ExamGuruDbContext db, Guid allocationId, CancellationToken ct)
    {
        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(() => UpdateInTransaction(db, allocationId, ct));
    }

    private static async Task UpdateInTransaction(ExamGuruDbContext db, Guid allocationId, CancellationToken ct)
    {
        // Serialize result calculations so simultaneous final station submissions
        // cannot overwrite the completed aggregate with an older snapshot.
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var lockKey = BitConverter.ToInt64(allocationId.ToByteArray(), 0);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock({lockKey})", ct);
        var allocation = await db.CaosceCandidateAllocations
            .Include(x => x.CaosceExamination).SingleAsync(x => x.Id == allocationId, ct);
        await db.Entry(allocation).ReloadAsync(ct);
        var expected = await db.CaosceStations.AsNoTracking()
            .Where(x => x.CaosceExaminationId == allocation.CaosceExaminationId && x.IsActive)
            .Select(x => x.Id).ToListAsync(ct);
        var sessions = await db.CaosceStationSessions.AsNoTracking()
            .Where(x => x.CaosceCandidateAllocationId == allocationId).ToListAsync(ct);
        var complete = expected.Count == 6 && sessions.Count == 6 &&
            expected.All(id => sessions.Count(s => s.CaosceStationId == id && s.Status == "Completed") == 1);
        if (!complete)
        {
            allocation.Status = sessions.Any(s => s.Status != "Pending") ? "InProgress" : "Pending";
            allocation.CompletedAtUtc = null;
            allocation.HasPassed = false;
        }
        else
        {
            var research = await db.CaosceResearchProjectScores.AsNoTracking().SingleOrDefaultAsync(x =>
                x.CaosceExaminationId == allocation.CaosceExaminationId &&
                x.CandidateId == allocation.CandidateId && x.Status == "Submitted", ct);
            allocation.Score = sessions.Sum(s => s.Score) + (research?.Score ?? 0);
            allocation.MaximumScore = sessions.Sum(s => s.MaximumScore) +
                (research is null ? 0 : allocation.CaosceExamination.ResearchProjectMaximumScore);
            allocation.PercentageScore = allocation.MaximumScore > 0
                ? Math.Round(allocation.Score / allocation.MaximumScore * 100, 2) : 0;
            var sessionIds = sessions.Select(s => s.Id).ToArray();
            var criticalFailure = await db.CaosceChecklistScores.AsNoTracking()
                .AnyAsync(s => sessionIds.Contains(s.CaosceStationSessionId) && s.CriticalItemFailed, ct);
            allocation.HasPassed = allocation.MaximumScore > 0 &&
                allocation.PercentageScore >= allocation.CaosceExamination.PassMarkPercentage && !criticalFailure;
            allocation.Status = "Completed";
            allocation.CompletedAtUtc ??= sessions.Max(s => s.CompletedAtUtc) ?? DateTime.UtcNow;
        }
        db.ChangeTracker.DetectChanges();
        if (db.Entry(allocation).Properties.Any(p => p.IsModified))
        {
            allocation.UpdatedAtUtc = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);
        }
        await transaction.CommitAsync(ct);
    }
}

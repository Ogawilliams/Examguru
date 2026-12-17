using System.Collections.Concurrent;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

// Normal requests run together. Pause/resume waits for requests already in flight
// and prevents a new request from reading stale session state during the change.
public static class ExamPauseGate
{
    private static readonly ConcurrentDictionary<string, Gate> Gates = new();
    public static async Task<IDisposable> Enter(string key, bool write, CancellationToken ct)
    {
        var gate = Gates.GetOrAdd(key, _ => new Gate());
        await gate.Admission.WaitAsync(ct);
        if (write)
        {
            try { await gate.Exclusive.WaitAsync(ct); }
            catch { gate.Admission.Release(); throw; }
            return new Lease(() => { gate.Exclusive.Release(); gate.Admission.Release(); });
        }
        try
        {
            bool first;
            lock (gate) { first = ++gate.Readers == 1; }
            // Admission serializes reader entry while the first reader acquires.
            if (first)
            {
                try { await gate.Exclusive.WaitAsync(ct); }
                catch { lock (gate) { gate.Readers--; } throw; }
            }
        }
        finally { gate.Admission.Release(); }
        return new Lease(() => { lock (gate) { if (--gate.Readers == 0) gate.Exclusive.Release(); } });
    }
    private sealed class Gate
    {
        public readonly SemaphoreSlim Admission = new(1,1);
        public readonly SemaphoreSlim Exclusive = new(1,1);
        public int Readers;
    }
    private sealed class Lease(Action release) : IDisposable
    {
        private Action? action = release;
        public void Dispose() => Interlocked.Exchange(ref action, null)?.Invoke();
    }
}

public sealed class ExamPauseFilter(ExamGuruDbContext db) : IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var ct = context.HttpContext.RequestAborted;
        Guid examId = Guid.Empty;
        var kind = "cbt";
        var args = context.ActionArguments;
        if (context.Controller is ExaminationSessionsController)
        {
            if (args.TryGetValue("id", out var id) && id is Guid sessionId)
                examId = await db.ExaminationSessions.Where(x => x.Id == sessionId).Select(x => x.ExaminationCandidate.ExaminationId).FirstOrDefaultAsync(ct);
            else if (args.TryGetValue("examinationId", out var exam) && exam is Guid direct) examId = direct;
            else if (args.TryGetValue("request", out var request))
            {
                var allocationId = request?.GetType().GetProperty("ExaminationCandidateId")?.GetValue(request);
                if (allocationId is Guid allocation)
                    examId = await db.ExaminationCandidates.Where(x => x.Id == allocation).Select(x => x.ExaminationId).FirstOrDefaultAsync(ct);
            }
        }
        else if (context.Controller is CaosceCandidateSessionsController or CaosceExaminerScoringController)
        {
            kind = "caosce";
            if (args.TryGetValue("sessionId", out var id) && id is Guid sessionId)
                examId = await db.CaosceStationSessions.Where(x => x.Id == sessionId).Select(x => x.CaosceCandidateAllocation.CaosceExaminationId).FirstOrDefaultAsync(ct);
        }
        if (examId == Guid.Empty) { await next(); return; }
        using (await ExamPauseGate.Enter(kind + examId, false, ct)) { await next(); }
    }
}

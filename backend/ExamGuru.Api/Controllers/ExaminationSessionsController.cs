using System.Security.Claims;
using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/examination-sessions")]
[Authorize]
public sealed class ExaminationSessionsController(
    ExamGuruDbContext db) : ControllerBase
{
    // =========================================================
    // ADMIN / INVIGILATOR: GET ALL SESSIONS
    // =========================================================

    [HttpGet]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Invigilator")]
    public async Task<IActionResult> GetAll(
        CancellationToken ct)
    {
        var now = DateTime.UtcNow;

        var sessions = await db.ExaminationSessions
            .AsNoTracking()
            .OrderByDescending(x => x.CreatedAtUtc)
            .Select(x => new
            {
                x.Id,
                x.ExaminationCandidateId,

                ExaminationId =
                    x.ExaminationCandidate.ExaminationId,

                ExaminationName =
                    x.ExaminationCandidate.Examination.Name,

                CandidateId =
                    x.ExaminationCandidate.CandidateId,

                ExaminationNumber =
                    x.ExaminationCandidate.Candidate
                        .ExaminationNumber,

                CandidateName =
                    x.ExaminationCandidate.Candidate.FirstName +
                    " " +
                    x.ExaminationCandidate.Candidate.LastName,

                x.StartedAtUtc,
                x.ExpiresAtUtc,
                x.SubmittedAtUtc,

                x.Status,

                x.Score,
                x.MaximumScore,
                x.PercentageScore,
                x.HasPassed,

                // Live monitoring
                x.ClientIpAddress,
                x.ClientUserAgent,
                x.WorkstationIdentifier,
                x.LastActivityAtUtc,

                // Reset audit
                x.ResetCount,
                x.LastResetAtUtc,
                x.LastResetReason,
                x.LastResetBy,

                IsExpired =
                    x.Status == "InProgress" &&
                    x.ExpiresAtUtc <= now,

                RemainingSeconds =
                    x.Status == "InProgress" &&
                    x.ExpiresAtUtc > now
                        ? Math.Max(
                            0,
                            (int)(
                                x.ExpiresAtUtc -
                                now)
                                .TotalSeconds)
                        : 0,

                x.CreatedAtUtc,
                x.UpdatedAtUtc
            })
            .ToListAsync(ct);

        return Ok(sessions);
    }

    // =========================================================
    // GET ONE SESSION
    // =========================================================

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(
        Guid id,
        CancellationToken ct)
    {
        if (!await CanAccessSessionAsync(id, ct))
        {
            return Forbid();
        }

        var now = DateTime.UtcNow;

        var session = await db.ExaminationSessions
            .AsNoTracking()
            .Where(x => x.Id == id)
            .Select(x => new
            {
                x.Id,
                x.ExaminationCandidateId,

                ExaminationId =
                    x.ExaminationCandidate.ExaminationId,

                ExaminationName =
                    x.ExaminationCandidate.Examination.Name,

                CandidateId =
                    x.ExaminationCandidate.CandidateId,

                ExaminationNumber =
                    x.ExaminationCandidate.Candidate
                        .ExaminationNumber,

                CandidateName =
                    x.ExaminationCandidate.Candidate.FirstName +
                    " " +
                    x.ExaminationCandidate.Candidate.LastName,

                x.StartedAtUtc,
                x.ExpiresAtUtc,
                x.SubmittedAtUtc,

                x.Status,

                x.Score,
                x.MaximumScore,
                x.PercentageScore,
                x.HasPassed,

                x.ClientIpAddress,
                x.ClientUserAgent,
                x.WorkstationIdentifier,
                x.LastActivityAtUtc,

                x.ResetCount,
                x.LastResetAtUtc,
                x.LastResetReason,
                x.LastResetBy,

                IsExpired =
                    x.Status == "InProgress" &&
                    x.ExpiresAtUtc <= now,

                RemainingSeconds =
                    x.Status == "InProgress" &&
                    x.ExpiresAtUtc > now
                        ? Math.Max(
                            0,
                            (int)(
                                x.ExpiresAtUtc -
                                now)
                                .TotalSeconds)
                        : 0,

                x.CreatedAtUtc,
                x.UpdatedAtUtc
            })
            .SingleOrDefaultAsync(ct);

        if (session is null)
        {
            return NotFound(
                "Examination session was not found.");
        }

        return Ok(session);
    }

    // =========================================================
    // GET QUESTIONS
    // =========================================================

    [HttpGet("{id:guid}/questions")]
    [Authorize(Roles = "Candidate")]
    public async Task<IActionResult> GetQuestions(
        Guid id,
        CancellationToken ct)
    {
        if (!await CanAccessSessionAsync(id, ct))
        {
            return Forbid();
        }

        var session = await db.ExaminationSessions
            .Include(x => x.ExaminationCandidate)
                .ThenInclude(x => x.Examination)
            .SingleOrDefaultAsync(
                x => x.Id == id,
                ct);

        if (session is null)
        {
            return NotFound(
                "Examination session was not found.");
        }

        if (!string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                $"Questions cannot be loaded because the session status is '{session.Status}'.");
        }

        if (DateTime.UtcNow >= session.ExpiresAtUtc)
        {
            return Conflict(new
            {
                message =
                    "The examination time has expired. An administrator or invigilator may grant additional time if this was caused by an approved interruption.",

                session.Id,
                session.ExpiresAtUtc,

                recoveryRequired = true
            });
        }

        var existingQuestions =
            await db.ExaminationSessionQuestions
                .Where(x =>
                    x.ExaminationSessionId == id)
                .ToListAsync(ct);

        if (!existingQuestions.Any())
        {
            var examination =
                session.ExaminationCandidate.Examination;

            var questions = await db.Questions
                .Where(x =>
                    x.SubjectId == examination.SubjectId &&
                    x.Status == "Approved" &&
                    x.IsActive)
                .ToListAsync(ct);

            if (questions.Count <
                examination.TotalQuestions)
            {
                return Conflict(new
                {
                    Message =
                        "There are not enough approved questions to prepare this examination session.",

                    examination.TotalQuestions,

                    AvailableQuestions =
                        questions.Count
                });
            }

            if (examination.RandomizeQuestions)
            {
                questions = questions
                    .OrderBy(_ => Guid.NewGuid())
                    .ToList();
            }

            questions = questions
                .Take(examination.TotalQuestions)
                .ToList();

            var sessionQuestions =
                questions
                    .Select((question, index) =>
                        new ExaminationSessionQuestion
                        {
                            ExaminationSessionId =
                                id,

                            QuestionId =
                                question.Id,

                            DisplayOrder =
                                index + 1
                        })
                    .ToList();

            db.ExaminationSessionQuestions
                .AddRange(sessionQuestions);

            await db.SaveChangesAsync(ct);
        }

        var savedAnswers =
            await db.CandidateAnswers
                .AsNoTracking()
                .Where(x =>
                    x.ExaminationSessionId == id)
                .Select(x => new
                {
                    x.QuestionId,
                    x.SelectedOptionId
                })
                .ToDictionaryAsync(
                    x => x.QuestionId,
                    x => x.SelectedOptionId,
                    ct);

        var randomizeOptions =
            session.ExaminationCandidate
                .Examination
                .RandomizeOptions;

        var questionsResult =
            await db.ExaminationSessionQuestions
                .AsNoTracking()
                .Where(x =>
                    x.ExaminationSessionId == id)
                .OrderBy(x => x.DisplayOrder)
                .Select(x => new
                {
                    x.DisplayOrder,

                    x.Question.Id,

                    x.Question.QuestionText,

                    x.Question.QuestionType,

                    x.Question.MaximumMark,

                    Options =
                        x.Question.Options
                            .OrderBy(
                                o => o.DisplayOrder)
                            .Select(o => new
                            {
                                o.Id,
                                o.OptionText,
                                o.DisplayOrder
                            })
                            .ToList()
                })
                .ToListAsync(ct);

        var result =
            questionsResult
                .Select(x => new
                {
                    x.DisplayOrder,
                    x.Id,
                    x.QuestionText,
                    x.QuestionType,
                    x.MaximumMark,

                    SelectedOptionId =
                        savedAnswers.TryGetValue(
                            x.Id,
                            out var selectedOptionId)
                            ? selectedOptionId
                            : null,

                    Options =
                        randomizeOptions
                            ? x.Options
                                .OrderBy(
                                    _ => Guid.NewGuid())
                                .ToList()
                            : x.Options
                })
                .ToList();

        return Ok(result);
    }

    // =========================================================
    // CANDIDATE: START / RESUME OWN EXAM
    // =========================================================

    [HttpPost("start-my")]
    [Authorize(Roles = "Candidate")]
    public async Task<IActionResult> StartMy(
        StartMyExaminationSessionRequest request,
        CancellationToken ct)
    {
        var candidateIdValue =
            User.FindFirstValue(
                ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub")
            ?? User.FindFirstValue("candidateId");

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

        var allocation =
            await db.ExaminationCandidates
                .Include(x => x.Examination)
                .Include(x => x.Candidate)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                            request.ExaminationCandidateId &&
                        x.CandidateId ==
                            candidateId,
                    ct);

        if (allocation is null)
        {
            return NotFound(
                "Candidate examination allocation was not found.");
        }

// =========================================================
// SECURITY: INITIAL PASSWORD MUST BE CHANGED
// =========================================================

if (allocation.Candidate.MustChangePassword)
{
    return Conflict(new
    {
        message =
            "You must change your initial password before starting an examination.",

        passwordChangeRequired =
            true
    });
}
        var existingSession =
            await db.ExaminationSessions
                .SingleOrDefaultAsync(
                    x =>
                        x.ExaminationCandidateId ==
                        allocation.Id,
                    ct);

        if (existingSession is not null)
        {
            if (string.Equals(
                    existingSession.Status,
                    "Reset",
                    StringComparison.OrdinalIgnoreCase))
            {
                if (!string.Equals(
                        allocation.Examination.Status,
                        "Active",
                        StringComparison.OrdinalIgnoreCase))
                {
                    return Conflict(
                        "The examination must be Active before a reset session can start.");
                }

                var restartedAtUtc =
                    DateTime.UtcNow;

                existingSession.StartedAtUtc =
                    restartedAtUtc;

                existingSession.ExpiresAtUtc =
                    restartedAtUtc.AddMinutes(
                        allocation.Examination
                            .DurationMinutes);

                existingSession.SubmittedAtUtc =
                    null;

                existingSession.Status =
                    "InProgress";

                existingSession.Score =
                    0;

                existingSession.MaximumScore =
                    0;

                existingSession.PercentageScore =
                    0;

                existingSession.HasPassed =
                    false;

                existingSession.IsResultPublished =
                    false;

                existingSession.ResultPublishedAtUtc =
                    null;

                existingSession.ClientIpAddress =
                    GetClientIpAddress();

                existingSession.ClientUserAgent =
                    GetClientUserAgent();

                existingSession.WorkstationIdentifier =
                    string.IsNullOrWhiteSpace(
                        request.WorkstationIdentifier)
                        ? null
                        : request.WorkstationIdentifier.Trim();

                existingSession.LastActivityAtUtc =
                    restartedAtUtc;

                existingSession.UpdatedAtUtc =
                    restartedAtUtc;

                allocation.Status =
                    "InProgress";

                allocation.UpdatedAtUtc =
                    restartedAtUtc;

                await db.SaveChangesAsync(ct);

                return Ok(new
                {
                    existingSession.Id,

                    existingSession
                        .ExaminationCandidateId,

                    allocation.ExaminationId,

                    ExaminationName =
                        allocation.Examination.Name,

                    allocation.CandidateId,

                    CandidateName =
                        allocation.Candidate.FirstName +
                        " " +
                        allocation.Candidate.LastName,

                    existingSession.StartedAtUtc,

                    existingSession.ExpiresAtUtc,

                    existingSession.Status,

                    existingSession.ClientIpAddress,

                    existingSession.WorkstationIdentifier,

                    existingSession.LastActivityAtUtc,

                    DurationMinutes =
                        allocation.Examination
                            .DurationMinutes,

                    RemainingSeconds =
                        allocation.Examination
                            .DurationMinutes * 60,

                    Resumed = false,

                    ResetRestart = true
                });
            }

            if (string.Equals(
                    existingSession.Status,
                    "InProgress",
                    StringComparison.OrdinalIgnoreCase))
            {
                existingSession.ClientIpAddress =
                    GetClientIpAddress();

                existingSession.ClientUserAgent =
                    GetClientUserAgent();

                if (!string.IsNullOrWhiteSpace(
                        request.WorkstationIdentifier))
                {
                    existingSession.WorkstationIdentifier =
                        request.WorkstationIdentifier.Trim();
                }

                existingSession.LastActivityAtUtc =
                    DateTime.UtcNow;

                existingSession.UpdatedAtUtc =
                    DateTime.UtcNow;

                await db.SaveChangesAsync(ct);

                if (DateTime.UtcNow >=
                    existingSession.ExpiresAtUtc)
                {
                    return Conflict(new
                    {
                        message =
                            "The examination session has expired. Please contact an administrator or invigilator if the examination was interrupted.",

                        existingSession.Id,

                        existingSession.ExpiresAtUtc,

                        recoveryRequired = true
                    });
                }

                return Ok(new
                {
                    existingSession.Id,

                    existingSession
                        .ExaminationCandidateId,

                    allocation.ExaminationId,

                    ExaminationName =
                        allocation.Examination.Name,

                    allocation.CandidateId,

                    CandidateName =
                        allocation.Candidate.FirstName +
                        " " +
                        allocation.Candidate.LastName,

                    existingSession.StartedAtUtc,

                    existingSession.ExpiresAtUtc,

                    existingSession.Status,

                    existingSession.ClientIpAddress,

                    existingSession.WorkstationIdentifier,

                    existingSession.LastActivityAtUtc,

                    DurationMinutes =
                        allocation.Examination
                            .DurationMinutes,

                    RemainingSeconds =
                        Math.Max(
                            0,
                            (int)(
                                existingSession.ExpiresAtUtc -
                                DateTime.UtcNow)
                                .TotalSeconds),

                    Resumed = true
                });
            }

            return Conflict(
                $"An examination session already exists with status '{existingSession.Status}'.");
        }

        if (!string.Equals(
                allocation.Status,
                "Pending",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                $"The allocation cannot be started because its status is '{allocation.Status}'.");
        }

        if (!string.Equals(
                allocation.Examination.Status,
                "Active",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "The examination must be Active before a session can start.");
        }

        var startedAtUtc =
            DateTime.UtcNow;

        var session =
            new ExaminationSession
            {
                ExaminationCandidateId =
                    allocation.Id,

                StartedAtUtc =
                    startedAtUtc,

                ExpiresAtUtc =
                    startedAtUtc.AddMinutes(
                        allocation.Examination
                            .DurationMinutes),

                Status =
                    "InProgress",

                Score = 0,

                MaximumScore = 0,

                PercentageScore = 0,

                HasPassed = false,

                ClientIpAddress =
                    GetClientIpAddress(),

                ClientUserAgent =
                    GetClientUserAgent(),

                WorkstationIdentifier =
                    string.IsNullOrWhiteSpace(
                        request.WorkstationIdentifier)
                        ? null
                        : request.WorkstationIdentifier.Trim(),

                LastActivityAtUtc =
                    startedAtUtc
            };

        allocation.Status =
            "InProgress";

        allocation.UpdatedAtUtc =
            startedAtUtc;

        db.ExaminationSessions
            .Add(session);

        await db.SaveChangesAsync(ct);

        return CreatedAtAction(
            nameof(GetById),
            new
            {
                id = session.Id
            },
            new
            {
                session.Id,

                session.ExaminationCandidateId,

                allocation.ExaminationId,

                ExaminationName =
                    allocation.Examination.Name,

                allocation.CandidateId,

                CandidateName =
                    allocation.Candidate.FirstName +
                    " " +
                    allocation.Candidate.LastName,

                session.StartedAtUtc,

                session.ExpiresAtUtc,

                session.Status,

                session.ClientIpAddress,

                session.WorkstationIdentifier,

                session.LastActivityAtUtc,

                DurationMinutes =
                    allocation.Examination
                        .DurationMinutes,

                RemainingSeconds =
                    Math.Max(
                        0,
                        (int)(
                            session.ExpiresAtUtc -
                            DateTime.UtcNow)
                            .TotalSeconds),

                Resumed = false
            });
    }

    // =========================================================
    // ADMIN / INVIGILATOR: START
    // =========================================================

    [HttpPost("start")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Invigilator")]
    public async Task<IActionResult> Start(
        StartExaminationSessionRequest request,
        CancellationToken ct)
    {
        var allocation =
            await db.ExaminationCandidates
                .Include(x => x.Examination)
                .Include(x => x.Candidate)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        request.ExaminationCandidateId,
                    ct);

        if (allocation is null)
        {
            return NotFound(
                "Candidate examination allocation was not found.");
        }

        if (!string.Equals(
                allocation.Status,
                "Pending",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                $"The allocation cannot be started because its status is '{allocation.Status}'.");
        }

        if (!string.Equals(
                allocation.Examination.Status,
                "Active",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "The examination must be Active before a session can start.");
        }

        var existingSession =
            await db.ExaminationSessions
                .SingleOrDefaultAsync(
                    x =>
                        x.ExaminationCandidateId ==
                        request.ExaminationCandidateId,
                    ct);

        if (existingSession is not null)
        {
            return Conflict(
                "An examination session already exists for this candidate allocation.");
        }

        var startedAtUtc =
            DateTime.UtcNow;

        var session =
            new ExaminationSession
            {
                ExaminationCandidateId =
                    allocation.Id,

                StartedAtUtc =
                    startedAtUtc,

                ExpiresAtUtc =
                    startedAtUtc.AddMinutes(
                        allocation.Examination
                            .DurationMinutes),

                Status =
                    "InProgress",

                Score = 0,

                MaximumScore = 0,

                PercentageScore = 0,

                HasPassed = false,

                ClientIpAddress =
                    GetClientIpAddress(),

                ClientUserAgent =
                    GetClientUserAgent(),

                WorkstationIdentifier =
                    string.IsNullOrWhiteSpace(
                        request.WorkstationIdentifier)
                        ? null
                        : request.WorkstationIdentifier.Trim(),

                LastActivityAtUtc =
                    startedAtUtc
            };

        allocation.Status =
            "InProgress";

        allocation.UpdatedAtUtc =
            startedAtUtc;

        db.ExaminationSessions
            .Add(session);

        await db.SaveChangesAsync(ct);

        return CreatedAtAction(
            nameof(GetById),
            new
            {
                id = session.Id
            },
            new
            {
                session.Id,

                session.ExaminationCandidateId,

                allocation.ExaminationId,

                ExaminationName =
                    allocation.Examination.Name,

                allocation.CandidateId,

                CandidateName =
                    allocation.Candidate.FirstName +
                    " " +
                    allocation.Candidate.LastName,

                session.StartedAtUtc,

                session.ExpiresAtUtc,

                session.Status,

                session.ClientIpAddress,

                session.WorkstationIdentifier,

                session.LastActivityAtUtc,

                DurationMinutes =
                    allocation.Examination
                        .DurationMinutes
            });
    }

    // =========================================================
    // ADMIN / INVIGILATOR: GRANT EXTRA TIME
    // =========================================================

    [HttpPatch("{id:guid}/grant-extra-time")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Invigilator")]
    public async Task<IActionResult> GrantExtraTime(
        Guid id,
        GrantExtraTimeRequest request,
        CancellationToken ct)
    {
        if (request.Minutes <= 0)
        {
            return BadRequest(
                "Extra time must be greater than zero minutes.");
        }

        if (request.Minutes > 240)
        {
            return BadRequest(
                "A maximum of 240 minutes can be granted in a single adjustment.");
        }

        var session =
            await db.ExaminationSessions
                .Include(x => x.ExaminationCandidate)
                    .ThenInclude(x => x.Candidate)
                .Include(x => x.ExaminationCandidate)
                    .ThenInclude(x => x.Examination)
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (session is null)
        {
            return NotFound(
                "Examination session was not found.");
        }

        if (!string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Extra time can only be granted to an examination that is still InProgress.");
        }

        var previousExpiry =
            session.ExpiresAtUtc;

        var now =
            DateTime.UtcNow;

        var extensionBase =
            previousExpiry > now
                ? previousExpiry
                : now;

        session.ExpiresAtUtc =
            extensionBase.AddMinutes(
                request.Minutes);

        session.UpdatedAtUtc =
            now;

        await db.SaveChangesAsync(ct);

        var remainingSeconds =
            Math.Max(
                0,
                (int)(
                    session.ExpiresAtUtc -
                    DateTime.UtcNow)
                    .TotalSeconds);

        return Ok(new
        {
            SessionId =
                session.Id,

            ExaminationName =
                session.ExaminationCandidate
                    .Examination.Name,

            CandidateId =
                session.ExaminationCandidate
                    .CandidateId,

            ExaminationNumber =
                session.ExaminationCandidate
                    .Candidate
                    .ExaminationNumber,

            CandidateName =
                session.ExaminationCandidate
                    .Candidate.FirstName +
                " " +
                session.ExaminationCandidate
                    .Candidate.LastName,

            PreviousExpiresAtUtc =
                previousExpiry,

            session.ExpiresAtUtc,

            ExtraMinutes =
                request.Minutes,

            RemainingSeconds =
                remainingSeconds,

            Reason =
                request.Reason,

            Message =
                "Additional examination time was granted successfully."
        });
    }

    // =========================================================
    // CANDIDATE: SESSION HEARTBEAT
    // =========================================================

    [HttpPatch("{id:guid}/heartbeat")]
    [Authorize(Roles = "Candidate")]
    public async Task<IActionResult> Heartbeat(
        Guid id,
        SessionHeartbeatRequest request,
        CancellationToken ct)
    {
        if (!await CanAccessSessionAsync(id, ct))
        {
            return Forbid();
        }

        var session =
            await db.ExaminationSessions
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (session is null)
        {
            return NotFound(
                "Examination session was not found.");
        }

        if (!string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Only an examination that is in progress can send a heartbeat.");
        }

        session.ClientIpAddress =
            GetClientIpAddress();

        session.ClientUserAgent =
            GetClientUserAgent();

        if (!string.IsNullOrWhiteSpace(
                request.WorkstationIdentifier))
        {
            session.WorkstationIdentifier =
                request.WorkstationIdentifier.Trim();
        }

        session.LastActivityAtUtc =
            DateTime.UtcNow;

        session.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            session.Id,
            session.LastActivityAtUtc,
            session.ClientIpAddress,
            session.WorkstationIdentifier
        });
    }

    // =========================================================
    // ADMIN / INVIGILATOR: RESET ONE SESSION
    // =========================================================

    [HttpPost("{id:guid}/reset")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Invigilator")]
    public async Task<IActionResult> ResetSession(
        Guid id,
        ResetExaminationSessionRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(
                request.Reason))
        {
            return BadRequest(
                "A reason is required when resetting an examination session.");
        }

        var session =
            await db.ExaminationSessions
                .Include(x => x.ExaminationCandidate)
                    .ThenInclude(x => x.Examination)
                .Include(x => x.ExaminationCandidate)
                    .ThenInclude(x => x.Candidate)
                .Include(x => x.Answers)
                .Include(x => x.SessionQuestions)
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (session is null)
        {
            return NotFound(
                "Examination session was not found.");
        }

        if (!string.Equals(
                session.ExaminationCandidate
                    .Examination.Status,
                "Active",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "A candidate examination can only be reset while the examination is Active.");
        }

        var administrator =
            GetCurrentAdministratorName();

        if (session.Answers.Count > 0)
        {
            db.CandidateAnswers.RemoveRange(
                session.Answers);
        }

        if (session.SessionQuestions.Count > 0)
        {
            db.ExaminationSessionQuestions.RemoveRange(
                session.SessionQuestions);
        }

        var now =
            DateTime.UtcNow;

        // Keep the existing session row for reset audit history,
        // but return it to a clean pre-start state. The timer will
        // start again only when the candidate clicks Start Test.
        session.StartedAtUtc =
            now;

        session.ExpiresAtUtc =
            now;

        session.SubmittedAtUtc =
            null;

        session.Status =
            "Reset";

        session.Score =
            0;

        session.MaximumScore =
            0;

        session.PercentageScore =
            0;

        session.HasPassed =
            false;

        session.IsResultPublished =
            false;

        session.ResultPublishedAtUtc =
            null;

        session.ResetCount += 1;

        session.LastResetAtUtc =
            now;

        session.LastResetReason =
            request.Reason.Trim();

        session.LastResetBy =
            administrator;

        session.LastActivityAtUtc =
            null;

        session.ClientIpAddress =
            null;

        session.ClientUserAgent =
            null;

        session.WorkstationIdentifier =
            null;

        session.UpdatedAtUtc =
            now;

        session.ExaminationCandidate.Status =
            "Pending";

        session.ExaminationCandidate.UpdatedAtUtc =
            now;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            SessionId =
                session.Id,

            CandidateId =
                session.ExaminationCandidate
                    .CandidateId,

            ExaminationNumber =
                session.ExaminationCandidate
                    .Candidate
                    .ExaminationNumber,

            CandidateName =
                session.ExaminationCandidate
                    .Candidate.FirstName +
                " " +
                session.ExaminationCandidate
                    .Candidate.LastName,

            ExaminationName =
                session.ExaminationCandidate
                    .Examination.Name,

            session.StartedAtUtc,

            session.ExpiresAtUtc,

            session.Status,

            session.ResetCount,

            session.LastResetAtUtc,

            session.LastResetReason,

            session.LastResetBy,

            Message =
                "The candidate examination was reset successfully and is ready to be started again."
        });
    }

    // =========================================================
    // ADMIN: RESET ALL ACTIVE SESSIONS FOR ONE EXAMINATION
    // =========================================================

    [HttpPost("reset-examination/{examinationId:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> ResetExaminationSessions(
        Guid examinationId,
        ResetExaminationSessionRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(
                request.Reason))
        {
            return BadRequest(
                "A reason is required when resetting examination sessions.");
        }

        var examination =
            await db.Examinations
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x => x.Id == examinationId,
                    ct);

        if (examination is null)
        {
            return NotFound(
                "Examination was not found.");
        }

        if (!string.Equals(
                examination.Status,
                "Active",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Candidate examinations can only be reset while the examination is Active.");
        }

        var sessions =
            await db.ExaminationSessions
                .Include(x => x.ExaminationCandidate)
                    .ThenInclude(x => x.Examination)
                .Include(x => x.Answers)
                .Include(x => x.SessionQuestions)
                .Where(x =>
                    x.ExaminationCandidate.ExaminationId ==
                        examinationId)
                .ToListAsync(ct);

        if (sessions.Count == 0)
        {
            return NotFound(
                "No examination sessions were found for this examination.");
        }

        var administrator =
            GetCurrentAdministratorName();

        var now =
            DateTime.UtcNow;

        foreach (var session in sessions)
        {
            if (session.Answers.Count > 0)
            {
                db.CandidateAnswers.RemoveRange(
                    session.Answers);
            }

            if (session.SessionQuestions.Count > 0)
            {
                db.ExaminationSessionQuestions.RemoveRange(
                    session.SessionQuestions);
            }

            session.StartedAtUtc =
                now;

            session.ExpiresAtUtc =
                now;

            session.SubmittedAtUtc =
                null;

            session.Status =
                "Reset";

            session.Score =
                0;

            session.MaximumScore =
                0;

            session.PercentageScore =
                0;

            session.HasPassed =
                false;

            session.IsResultPublished =
                false;

            session.ResultPublishedAtUtc =
                null;

            session.ResetCount += 1;

            session.LastResetAtUtc =
                now;

            session.LastResetReason =
                request.Reason.Trim();

            session.LastResetBy =
                administrator;

            session.LastActivityAtUtc =
                null;

            session.ClientIpAddress =
                null;

            session.ClientUserAgent =
                null;

            session.WorkstationIdentifier =
                null;

            session.UpdatedAtUtc =
                now;

            session.ExaminationCandidate.Status =
                "Pending";

            session.ExaminationCandidate.UpdatedAtUtc =
                now;
        }

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            ExaminationId =
                examinationId,

            ResetSessions =
                sessions.Count,

            ResetAtUtc =
                now,

            Reason =
                request.Reason.Trim(),

            ResetBy =
                administrator,

            Message =
                $"{sessions.Count} examination session(s) were reset successfully and are ready to be started again."
        });
    }

    // =========================================================
    // SAVE / UPDATE ANSWER
    // =========================================================

    [HttpPost("{id:guid}/answers")]
    [Authorize(Roles = "Candidate")]
    public async Task<IActionResult> SaveAnswer(
        Guid id,
        SaveCandidateAnswerRequest request,
        CancellationToken ct)
    {
        if (!await CanAccessSessionAsync(id, ct))
        {
            return Forbid();
        }

        var session =
            await db.ExaminationSessions
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (session is null)
        {
            return NotFound(
                "Examination session was not found.");
        }

        if (!string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                $"Answers cannot be submitted because the session status is '{session.Status}'.");
        }

        if (DateTime.UtcNow >=
            session.ExpiresAtUtc)
        {
            return Conflict(new
            {
                message =
                    "The examination time has expired.",

                recoveryRequired =
                    true
            });
        }

        var sessionQuestion =
            await db.ExaminationSessionQuestions
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x =>
                        x.ExaminationSessionId ==
                            id &&
                        x.QuestionId ==
                            request.QuestionId,
                    ct);

        if (sessionQuestion is null)
        {
            return BadRequest(
                "The selected question does not belong to this examination session.");
        }

        var selectedOption =
            await db.QuestionOptions
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                            request.SelectedOptionId &&
                        x.QuestionId ==
                            request.QuestionId,
                    ct);

        if (selectedOption is null)
        {
            return BadRequest(
                "The selected option does not belong to the selected question.");
        }

        var question =
            await db.Questions
                .AsNoTracking()
                .SingleAsync(
                    x =>
                        x.Id ==
                        request.QuestionId,
                    ct);

        var answer =
            await db.CandidateAnswers
                .SingleOrDefaultAsync(
                    x =>
                        x.ExaminationSessionId ==
                            id &&
                        x.QuestionId ==
                            request.QuestionId,
                    ct);

        if (answer is null)
        {
            answer =
                new CandidateAnswer
                {
                    ExaminationSessionId =
                        id,

                    QuestionId =
                        request.QuestionId,

                    SelectedOptionId =
                        request.SelectedOptionId,

                    IsCorrect =
                        selectedOption.IsCorrect,

                    AwardedMark =
                        selectedOption.IsCorrect
                            ? question.MaximumMark
                            : 0,

                    AnsweredAtUtc =
                        DateTime.UtcNow
                };

            db.CandidateAnswers
                .Add(answer);
        }
        else
        {
            answer.SelectedOptionId =
                request.SelectedOptionId;

            answer.IsCorrect =
                selectedOption.IsCorrect;

            answer.AwardedMark =
                selectedOption.IsCorrect
                    ? question.MaximumMark
                    : 0;

            answer.AnsweredAtUtc =
                DateTime.UtcNow;

            answer.UpdatedAtUtc =
                DateTime.UtcNow;
        }

        // Any answer activity also counts as live activity.
        session.ClientIpAddress =
            GetClientIpAddress();

        session.ClientUserAgent =
            GetClientUserAgent();

        session.LastActivityAtUtc =
            DateTime.UtcNow;

        session.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            answer.Id,

            answer.ExaminationSessionId,

            answer.QuestionId,

            answer.SelectedOptionId,

            answer.AnsweredAtUtc,

            Message =
                "Answer saved successfully."
        });
    }

    // =========================================================
    // SUBMIT EXAMINATION
    // =========================================================

    [HttpPost("{id:guid}/submit")]
    [Authorize(Roles = "Candidate")]
    public async Task<IActionResult> Submit(
        Guid id,
        CancellationToken ct)
    {
        if (!await CanAccessSessionAsync(id, ct))
        {
            return Forbid();
        }

        var session =
            await db.ExaminationSessions
                .Include(x => x.ExaminationCandidate)
                    .ThenInclude(x => x.Examination)
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (session is null)
        {
            return NotFound(
                "Examination session was not found.");
        }

        if (!string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                $"The examination cannot be submitted because its status is '{session.Status}'.");
        }

        var sessionQuestions =
            await db.ExaminationSessionQuestions
                .AsNoTracking()
                .Where(x =>
                    x.ExaminationSessionId ==
                    id)
                .Select(x => new
                {
                    x.QuestionId,

                    x.Question.MaximumMark
                })
                .ToListAsync(ct);

        if (sessionQuestions.Count == 0)
        {
            return Conflict(
                "No questions have been assigned to this examination session.");
        }

        var answers =
            await db.CandidateAnswers
                .Where(x =>
                    x.ExaminationSessionId ==
                    id)
                .ToListAsync(ct);

        var score =
            answers.Sum(
                x => x.AwardedMark);

        var maximumScore =
            sessionQuestions.Sum(
                x => x.MaximumMark);

        var percentageScore =
            maximumScore > 0
                ? Math.Round(
                    (score / maximumScore) *
                    100,
                    2)
                : 0;

        var passMark =
            session.ExaminationCandidate
                .Examination
                .PassMarkPercentage;

        var hasPassed =
            percentageScore >=
            passMark;

        session.Score =
            score;

        session.MaximumScore =
            maximumScore;

        session.PercentageScore =
            percentageScore;

        session.HasPassed =
            hasPassed;

        session.SubmittedAtUtc =
            DateTime.UtcNow;

        session.Status =
            "Submitted";

        session.LastActivityAtUtc =
            DateTime.UtcNow;

        session.UpdatedAtUtc =
            DateTime.UtcNow;

        session.ExaminationCandidate.Status =
            "Completed";

        session.ExaminationCandidate.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            session.Id,

            ExaminationName =
                session.ExaminationCandidate
                    .Examination.Name,

            session.Score,

            session.MaximumScore,

            session.PercentageScore,

            PassMarkPercentage =
                passMark,

            session.HasPassed,

            AnsweredQuestions =
                answers.Count,

            TotalQuestions =
                sessionQuestions.Count,

            session.SubmittedAtUtc,

            session.Status
        });
    }

    // =========================================================
    // HELPERS
    // =========================================================

    private string? GetClientIpAddress()
    {
        /*
         * X-Forwarded-For should only be trusted when the
         * application is behind a trusted/configured proxy.
         * Otherwise RemoteIpAddress is authoritative.
         */
        var forwardedFor =
            Request.Headers["X-Forwarded-For"]
                .FirstOrDefault();

        if (!string.IsNullOrWhiteSpace(
                forwardedFor))
        {
            return forwardedFor
                .Split(',')
                .First()
                .Trim();
        }

        return HttpContext
            .Connection
            .RemoteIpAddress
            ?.ToString();
    }

    private string? GetClientUserAgent()
    {
        var userAgent =
            Request.Headers.UserAgent
                .ToString();

        return string.IsNullOrWhiteSpace(
                userAgent)
            ? null
            : userAgent;
    }

    private string GetCurrentAdministratorName()
    {
        return User.FindFirstValue(
                   ClaimTypes.Name)
               ?? User.FindFirstValue(
                   "name")
               ?? User.Identity?.Name
               ?? User.FindFirstValue(
                   ClaimTypes.NameIdentifier)
               ?? "Administrative User";
    }

    // =========================================================
    // OWNERSHIP SECURITY
    // =========================================================

    private async Task<bool> CanAccessSessionAsync(
        Guid sessionId,
        CancellationToken ct)
    {
        if (
            User.IsInRole(
                "SuperAdministrator") ||
            User.IsInRole(
                "CentreAdministrator") ||
            User.IsInRole(
                "Invigilator"))
        {
            return true;
        }

        var candidateIdValue =
            User.FindFirstValue(
                ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue("sub")
            ?? User.FindFirstValue(
                "candidateId");

        if (!Guid.TryParse(
                candidateIdValue,
                out var candidateId))
        {
            return false;
        }

        return await db.ExaminationSessions
            .AsNoTracking()
            .AnyAsync(
                x =>
                    x.Id ==
                        sessionId &&
                    x.ExaminationCandidate
                        .CandidateId ==
                        candidateId,
                ct);
    }
}

// =============================================================
// REQUEST MODELS
// =============================================================

public sealed class StartExaminationSessionRequest
{
    public Guid ExaminationCandidateId { get; set; }

    public string? WorkstationIdentifier { get; set; }
}

public sealed class StartMyExaminationSessionRequest
{
    public Guid ExaminationCandidateId { get; set; }

    public string? WorkstationIdentifier { get; set; }
}

public sealed class SaveCandidateAnswerRequest
{
    public Guid QuestionId { get; set; }

    public Guid SelectedOptionId { get; set; }
}

public sealed class GrantExtraTimeRequest
{
    public int Minutes { get; set; }

    public string? Reason { get; set; }
}

public sealed class SessionHeartbeatRequest
{
    public string? WorkstationIdentifier { get; set; }
}

public sealed class ResetExaminationSessionRequest
{
    public string Reason { get; set; }
        = string.Empty;
}
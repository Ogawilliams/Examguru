using System.Security.Claims;
using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/caosce-candidate-sessions")]
[Authorize(Roles = "Candidate")]
public sealed class CaosceCandidateSessionsController(
    ExamGuruDbContext db) : ControllerBase
{
    // =========================================================
    // GET MY CAOSCE ALLOCATIONS
    // =========================================================

    [HttpGet("my")]
    public async Task<IActionResult> GetMyAllocations(
        CancellationToken ct)
    {
        var candidateId = GetCurrentCandidateId();

        if (!candidateId.HasValue)
        {
            return Unauthorized(new
            {
                message =
                    "Candidate identity could not be determined."
            });
        }

        var allocations =
            await db.CaosceCandidateAllocations
                .AsNoTracking()
                .Where(x =>
                    x.CandidateId == candidateId.Value)
                .OrderByDescending(x => x.CreatedAtUtc)
                .Select(x => new
                {
                    x.Id,
                    x.CaosceExaminationId,

                    ExaminationName =
                        x.CaosceExamination.Name,

                    ExaminationCode =
                        x.CaosceExamination.Code,

                    ExaminationDate =
                        x.CaosceExamination.ExaminationDate,

                    Venue =
                        x.CaosceExamination.Venue,

                    Instructions =
                        x.CaosceExamination.Instructions,

                    ExaminationStatus =
                        x.CaosceExamination.Status,

                    x.Status,
                    x.Score,
                    x.MaximumScore,
                    x.PercentageScore,
                    x.HasPassed,
                    x.IsResultPublished,
                    x.ResultPublishedAtUtc,
                    x.CompletedAtUtc,

                    Stations =
                        x.StationSessions
                            .OrderBy(s =>
                                s.CaosceStation.StationNumber)
                            .Select(s => new
                            {
                                SessionId = s.Id,

                                s.CaosceStationId,

                                StationNumber =
                                    s.CaosceStation.StationNumber,

                                StationCode =
                                    s.CaosceStation.StationCode,

                                StationName =
                                    s.CaosceStation.Name,

                                StationType =
                                    s.CaosceStation.StationType,

                                DurationMinutes =
                                    s.CaosceStation.DurationMinutes,

                                CandidateInstructions =
                                    s.CaosceStation
                                        .CandidateInstructions,

                                s.Status,
                                s.StartedAtUtc,
                                s.CompletedAtUtc,
                                s.Score,
                                s.MaximumScore,
                                s.PercentageScore,
                                s.HasPassed
                            })
                            .ToList(),

                    x.CreatedAtUtc,
                    x.UpdatedAtUtc
                })
                .ToListAsync(ct);

        return Ok(allocations);
    }

    // =========================================================
    // GET ONE STATION SESSION
    // =========================================================

    [HttpGet("{sessionId:guid}")]
    public async Task<IActionResult> GetSession(
        Guid sessionId,
        CancellationToken ct)
    {
        var candidateId = GetCurrentCandidateId();

        if (!candidateId.HasValue)
        {
            return Unauthorized(new
            {
                message =
                    "Candidate identity could not be determined."
            });
        }

        var now = DateTime.UtcNow;

        var session =
            await db.CaosceStationSessions
                .AsNoTracking()
                .Where(x =>
                    x.Id == sessionId &&
                    x.CaosceCandidateAllocation.CandidateId ==
                        candidateId.Value)
                .Select(x => new
                {
                    x.Id,
                    x.CaosceCandidateAllocationId,
                    x.CaosceStationId,

                    ExaminationId =
                        x.CaosceCandidateAllocation
                            .CaosceExaminationId,

                    ExaminationName =
                        x.CaosceCandidateAllocation
                            .CaosceExamination.Name,

                    ExaminationCode =
                        x.CaosceCandidateAllocation
                            .CaosceExamination.Code,

                    ExaminationStatus =
                        x.CaosceCandidateAllocation
                            .CaosceExamination.Status,

                    StationNumber =
                        x.CaosceStation.StationNumber,

                    StationCode =
                        x.CaosceStation.StationCode,

                    StationName =
                        x.CaosceStation.Name,

                    StationType =
                        x.CaosceStation.StationType,

                    DurationMinutes =
                        x.CaosceStation.DurationMinutes,

                    CandidateInstructions =
                        x.CaosceStation
                            .CandidateInstructions,

                    x.Status,
                    x.StartedAtUtc,
                    x.CompletedAtUtc,
                    x.Score,
                    x.MaximumScore,
                    x.PercentageScore,
                    x.HasPassed,

                    RemainingSeconds =
                        x.Status == "InProgress" &&
                        x.StartedAtUtc.HasValue
                            ? Math.Max(
                                0,
                                (int)(
                                    x.StartedAtUtc.Value
                                        .AddMinutes(
                                            x.CaosceStation
                                                .DurationMinutes)
                                    - now)
                                    .TotalSeconds)
                            : 0
                })
                .SingleOrDefaultAsync(ct);

        if (session is null)
        {
            return NotFound(
                "CAOSCE station session was not found.");
        }

        return Ok(session);
    }

    // =========================================================
    // START / RESUME QUESTION STATION
    // =========================================================

    [HttpPost("{sessionId:guid}/start")]
    public async Task<IActionResult> Start(
        Guid sessionId,
        CancellationToken ct)
    {
        var candidateId = GetCurrentCandidateId();

        if (!candidateId.HasValue)
        {
            return Unauthorized(new
            {
                message =
                    "Candidate identity could not be determined."
            });
        }

        var session =
            await db.CaosceStationSessions
                .Include(x => x.CaosceStation)
                .Include(x => x.CaosceCandidateAllocation)
                    .ThenInclude(x => x.CaosceExamination)
                .Include(x => x.CaosceCandidateAllocation)
                    .ThenInclude(x => x.Candidate)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == sessionId &&
                        x.CaosceCandidateAllocation.CandidateId ==
                            candidateId.Value,
                    ct);

        if (session is null)
        {
            return NotFound(
                "CAOSCE station session was not found.");
        }

        if (!string.Equals(
                session.CaosceStation.StationType,
                "Question",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Procedure stations must be completed with an assigned examiner.");
        }

        if (!session.CaosceStation.IsActive)
        {
            return Conflict(
                "This CAOSCE station is inactive.");
        }

        if (!string.Equals(
                session.CaosceCandidateAllocation
                    .CaosceExamination.Status,
                "Active",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "The CAOSCE examination is not currently active.");
        }

        if (!string.Equals(
                session.CaosceCandidateAllocation
                    .Candidate.Status,
                "Active",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "The candidate account is not active.");
        }

        if (session.CaosceCandidateAllocation
            .Candidate.MustChangePassword)
        {
            return Conflict(new
            {
                message =
                    "You must change your initial password before starting CAOSCE.",

                passwordChangeRequired = true
            });
        }

        if (string.Equals(
                session.Status,
                "Completed",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "This CAOSCE Question station has already been completed.");
        }

        // -----------------------------------------------------
        // RESUME
        // -----------------------------------------------------

        if (string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            if (!session.StartedAtUtc.HasValue)
            {
                return Conflict(
                    "The station is InProgress but has no start time.");
            }

            var expiresAtUtc =
                session.StartedAtUtc.Value.AddMinutes(
                    session.CaosceStation.DurationMinutes);

            if (DateTime.UtcNow >= expiresAtUtc)
            {
                return Conflict(new
                {
                    message =
                        "The time for this CAOSCE Question station has expired.",

                    sessionId = session.Id,
                    expiresAtUtc,
                    timeExpired = true
                });
            }

            return Ok(
                CreateStartResponse(
                    session,
                    resumed: true));
        }

        if (!string.Equals(
                session.Status,
                "Pending",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                $"This station cannot be started because its status is '{session.Status}'.");
        }

        var now = DateTime.UtcNow;

        session.StartedAtUtc = now;
        session.Status = "InProgress";
        session.UpdatedAtUtc = now;

        if (string.Equals(
                session.CaosceCandidateAllocation.Status,
                "Pending",
                StringComparison.OrdinalIgnoreCase))
        {
            session.CaosceCandidateAllocation.Status =
                "InProgress";

            session.CaosceCandidateAllocation.UpdatedAtUtc =
                now;
        }

        await db.SaveChangesAsync(ct);

        return Ok(
            CreateStartResponse(
                session,
                resumed: false));
    }

    // =========================================================
    // GET QUESTIONS
    //
    // Correct answers are NEVER returned.
    // =========================================================

    [HttpGet("{sessionId:guid}/questions")]
    public async Task<IActionResult> GetQuestions(
        Guid sessionId,
        CancellationToken ct)
    {
        var candidateId = GetCurrentCandidateId();

        if (!candidateId.HasValue)
        {
            return Unauthorized(new
            {
                message =
                    "Candidate identity could not be determined."
            });
        }

        var session =
            await db.CaosceStationSessions
                .Include(x => x.CaosceStation)
                .Include(x => x.CaosceCandidateAllocation)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == sessionId &&
                        x.CaosceCandidateAllocation.CandidateId ==
                            candidateId.Value,
                    ct);

        if (session is null)
        {
            return NotFound(
                "CAOSCE station session was not found.");
        }

        if (!string.Equals(
                session.CaosceStation.StationType,
                "Question",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Questions are available only for CAOSCE Question stations.");
        }

        if (!string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "The Question station must be started before loading questions.");
        }

        if (!session.StartedAtUtc.HasValue)
        {
            return Conflict(
                "The station does not have a valid start time.");
        }

        var expiresAtUtc =
            session.StartedAtUtc.Value.AddMinutes(
                session.CaosceStation.DurationMinutes);

        if (DateTime.UtcNow >= expiresAtUtc)
        {
            return Conflict(new
            {
                message =
                    "The time for this CAOSCE Question station has expired.",

                timeExpired = true,
                expiresAtUtc
            });
        }

        var savedAnswers =
            await db.CaosceQuestionAnswers
                .AsNoTracking()
                .Where(x =>
                    x.CaosceStationSessionId ==
                    sessionId)
                .Select(x => new
                {
                    x.CaosceQuestionId,
                    x.SelectedOptionId
                })
                .ToDictionaryAsync(
                    x => x.CaosceQuestionId,
                    x => x.SelectedOptionId,
                    ct);

        var questions =
            await db.CaosceStationQuestions
                .AsNoTracking()
                .Where(x =>
                    x.CaosceStationId ==
                    session.CaosceStationId)
                .OrderBy(x => x.DisplayOrder)
                .Select(x => new
                {
                    x.DisplayOrder,

                    x.CaosceQuestionId,

                    x.CaosceQuestion.QuestionText,

                    x.CaosceQuestion.QuestionType,

                    x.CaosceQuestion.MaximumMark,

                    Options =
                        x.CaosceQuestion.Options
                            .OrderBy(o => o.DisplayOrder)
                            .Select(o => new
                            {
                                o.Id,
                                o.OptionText,
                                o.DisplayOrder
                            })
                            .ToList()
                })
                .ToListAsync(ct);

        if (questions.Count == 0)
        {
            return Conflict(
                "No questions have been configured for this CAOSCE Question station.");
        }

        var result =
            questions
                .Select(x => new
                {
                    x.DisplayOrder,

                    x.CaosceQuestionId,

                    x.QuestionText,

                    x.QuestionType,

                    x.MaximumMark,

                    SelectedOptionId =
                        savedAnswers.TryGetValue(
                            x.CaosceQuestionId,
                            out var selectedOptionId)
                                ? selectedOptionId
                                : (Guid?)null,

                    x.Options
                })
                .ToList();

        return Ok(new
        {
            session.Id,

            StationNumber =
                session.CaosceStation.StationNumber,

            StationName =
                session.CaosceStation.Name,

            session.StartedAtUtc,

            expiresAtUtc,

            RemainingSeconds =
                Math.Max(
                    0,
                    (int)(
                        expiresAtUtc -
                        DateTime.UtcNow)
                        .TotalSeconds),

            Questions = result
        });
    }

    // =========================================================
    // SAVE / UPDATE ANSWER
    // =========================================================

    [HttpPost("{sessionId:guid}/answers")]
    public async Task<IActionResult> SaveAnswer(
        Guid sessionId,
        SaveCaosceQuestionAnswerRequest request,
        CancellationToken ct)
    {
        var candidateId = GetCurrentCandidateId();

        if (!candidateId.HasValue)
        {
            return Unauthorized(new
            {
                message =
                    "Candidate identity could not be determined."
            });
        }

        var session =
            await db.CaosceStationSessions
                .Include(x => x.CaosceStation)
                .Include(x => x.CaosceCandidateAllocation)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == sessionId &&
                        x.CaosceCandidateAllocation.CandidateId ==
                            candidateId.Value,
                    ct);

        if (session is null)
        {
            return NotFound(
                "CAOSCE station session was not found.");
        }

        if (!string.Equals(
                session.CaosceStation.StationType,
                "Question",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Answers cannot be submitted to a Procedure station.");
        }

        if (!string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Answers can only be saved while the station is InProgress.");
        }

        if (!session.StartedAtUtc.HasValue)
        {
            return Conflict(
                "The station session does not have a valid start time.");
        }

        var expiresAtUtc =
            session.StartedAtUtc.Value.AddMinutes(
                session.CaosceStation.DurationMinutes);

        if (DateTime.UtcNow >= expiresAtUtc)
        {
            return Conflict(new
            {
                message =
                    "The time for this CAOSCE Question station has expired.",

                timeExpired = true
            });
        }

        var stationQuestion =
            await db.CaosceStationQuestions
                .AsNoTracking()
                .Where(x =>
                    x.CaosceStationId ==
                        session.CaosceStationId &&
                    x.CaosceQuestionId ==
                        request.CaosceQuestionId)
                .Select(x => new
                {
                    x.CaosceQuestionId,

                    x.CaosceQuestion.QuestionType,

                    x.CaosceQuestion.MaximumMark
                })
                .SingleOrDefaultAsync(ct);

        if (stationQuestion is null)
        {
            return BadRequest(
                "The selected CAOSCE question does not belong to this station.");
        }

        if (!string.Equals(
                stationQuestion.QuestionType,
                "SingleChoice",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Only SingleChoice questions are currently supported in CAOSCE.");
        }

        var selectedOption =
            await db.CaosceQuestionOptions
                .AsNoTracking()
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                            request.SelectedOptionId &&
                        x.CaosceQuestionId ==
                            request.CaosceQuestionId,
                    ct);

        if (selectedOption is null)
        {
            return BadRequest(
                "The selected option does not belong to the selected CAOSCE question.");
        }

        var answer =
            await db.CaosceQuestionAnswers
                .SingleOrDefaultAsync(
                    x =>
                        x.CaosceStationSessionId ==
                            sessionId &&
                        x.CaosceQuestionId ==
                            request.CaosceQuestionId,
                    ct);

        var now = DateTime.UtcNow;

        if (answer is null)
        {
            answer =
                new CaosceQuestionAnswer
                {
                    CaosceStationSessionId =
                        session.Id,

                    CaosceQuestionId =
                        request.CaosceQuestionId,

                    SelectedOptionId =
                        request.SelectedOptionId,

                    IsCorrect =
                        selectedOption.IsCorrect,

                    AwardedMark =
                        selectedOption.IsCorrect
                            ? stationQuestion.MaximumMark
                            : 0,

                    AnsweredAtUtc = now
                };

            db.CaosceQuestionAnswers.Add(answer);
        }
        else
        {
            answer.SelectedOptionId =
                request.SelectedOptionId;

            answer.IsCorrect =
                selectedOption.IsCorrect;

            answer.AwardedMark =
                selectedOption.IsCorrect
                    ? stationQuestion.MaximumMark
                    : 0;

            answer.AnsweredAtUtc = now;
            answer.UpdatedAtUtc = now;
        }

        session.UpdatedAtUtc = now;

        await db.SaveChangesAsync(ct);

        // IMPORTANT:
        // Never return correctness while examination is running.

        return Ok(new
        {
            answer.Id,

            answer.CaosceStationSessionId,

            answer.CaosceQuestionId,

            answer.SelectedOptionId,

            answer.AnsweredAtUtc,

            Message =
                "CAOSCE answer saved successfully."
        });
    }

    // =========================================================
    // SUBMIT QUESTION STATION
    // =========================================================

    [HttpPost("{sessionId:guid}/submit")]
    public async Task<IActionResult> Submit(
        Guid sessionId,
        CancellationToken ct)
    {
        var candidateId = GetCurrentCandidateId();

        if (!candidateId.HasValue)
        {
            return Unauthorized(new
            {
                message =
                    "Candidate identity could not be determined."
            });
        }

        var session =
            await db.CaosceStationSessions
                .Include(x => x.CaosceStation)
                .Include(x => x.CaosceCandidateAllocation)
                    .ThenInclude(x => x.CaosceExamination)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == sessionId &&
                        x.CaosceCandidateAllocation.CandidateId ==
                            candidateId.Value,
                    ct);

        if (session is null)
        {
            return NotFound(
                "CAOSCE station session was not found.");
        }

        if (!string.Equals(
                session.CaosceStation.StationType,
                "Question",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Procedure stations must be completed by an assigned examiner.");
        }

        if (!string.Equals(
                session.Status,
                "InProgress",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                $"The station cannot be submitted because its status is '{session.Status}'.");
        }

        var stationQuestions =
            await db.CaosceStationQuestions
                .AsNoTracking()
                .Where(x =>
                    x.CaosceStationId ==
                    session.CaosceStationId)
                .Select(x => new
                {
                    x.CaosceQuestionId,

                    x.CaosceQuestion.MaximumMark
                })
                .ToListAsync(ct);

        if (stationQuestions.Count == 0)
        {
            return Conflict(
                "No questions have been configured for this CAOSCE station.");
        }

        var answers =
            await db.CaosceQuestionAnswers
                .AsNoTracking()
                .Where(x =>
                    x.CaosceStationSessionId ==
                    session.Id)
                .ToListAsync(ct);

        var score =
            answers.Sum(x => x.AwardedMark);

        var maximumScore =
            stationQuestions.Sum(x =>
                x.MaximumMark);

        var percentageScore =
            maximumScore > 0
                ? Math.Round(
                    score / maximumScore * 100,
                    2)
                : 0;

        var passMark =
            session.CaosceCandidateAllocation
                .CaosceExamination
                .PassMarkPercentage;

        var hasPassed =
            percentageScore >= passMark;

        var now = DateTime.UtcNow;

        session.Score = score;
        session.MaximumScore = maximumScore;
        session.PercentageScore = percentageScore;
        session.HasPassed = hasPassed;
        session.Status = "Completed";
        session.CompletedAtUtc = now;
        session.UpdatedAtUtc = now;

        await db.SaveChangesAsync(ct);

        await UpdateAllocationProgress(
            session.CaosceCandidateAllocationId,
            ct);

        return Ok(new
        {
            session.Id,

            StationNumber =
                session.CaosceStation.StationNumber,

            StationName =
                session.CaosceStation.Name,

            session.Score,

            session.MaximumScore,

            session.PercentageScore,

            PassMarkPercentage =
                passMark,

            session.HasPassed,

            AnsweredQuestions =
                answers.Count,

            TotalQuestions =
                stationQuestions.Count,

            session.CompletedAtUtc,

            session.Status,

            Message =
                "CAOSCE Question station submitted successfully."
        });
    }

    // =========================================================
    // UPDATE ALLOCATION PROGRESS
    // =========================================================

    private Task UpdateAllocationProgress(Guid allocationId, CancellationToken ct) =>
        CaosceResultCalculation.Update(db, allocationId, ct);


    // =========================================================
    // START RESPONSE
    // =========================================================

    private static object CreateStartResponse(
        CaosceStationSession session,
        bool resumed)
    {
        var startedAtUtc =
            session.StartedAtUtc ??
            DateTime.UtcNow;

        var expiresAtUtc =
            startedAtUtc.AddMinutes(
                session.CaosceStation.DurationMinutes);

        return new
        {
            session.Id,

            session.CaosceCandidateAllocationId,

            session.CaosceStationId,

            ExaminationName =
                session.CaosceCandidateAllocation
                    .CaosceExamination.Name,

            ExaminationCode =
                session.CaosceCandidateAllocation
                    .CaosceExamination.Code,

            StationNumber =
                session.CaosceStation.StationNumber,

            StationCode =
                session.CaosceStation.StationCode,

            StationName =
                session.CaosceStation.Name,

            StationType =
                session.CaosceStation.StationType,

            CandidateInstructions =
                session.CaosceStation
                    .CandidateInstructions,

            DurationMinutes =
                session.CaosceStation.DurationMinutes,

            session.StartedAtUtc,

            ExpiresAtUtc =
                expiresAtUtc,

            RemainingSeconds =
                Math.Max(
                    0,
                    (int)(
                        expiresAtUtc -
                        DateTime.UtcNow)
                        .TotalSeconds),

            session.Status,

            Resumed = resumed
        };
    }

    // =========================================================
    // CURRENT CANDIDATE
    // =========================================================

    private Guid? GetCurrentCandidateId()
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
            return null;
        }

        return candidateId;
    }
}

// =============================================================
// REQUEST MODEL
// =============================================================

public sealed class SaveCaosceQuestionAnswerRequest
{
    public Guid CaosceQuestionId { get; set; }

    public Guid SelectedOptionId { get; set; }
}
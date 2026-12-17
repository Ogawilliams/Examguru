using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/caosce-questions")]
[Authorize]
public sealed class CaosceQuestionsController(
    ExamGuruDbContext db) : ControllerBase
{
    // =========================================================
    // GET ALL CAOSCE QUESTIONS
    //
    // GET /api/caosce-questions
    //
    // Optional filters:
    //
    // ?programmeId={guid}
    // ?status=Draft
    // ?difficultyLevel=Moderate
    // ?isActive=true
    // ?search=hypertension
    //
    // IMPORTANT:
    // This controller uses ONLY the CAOSCE question bank.
    // It does NOT use:
    //
    // - Question
    // - QuestionOption
    // - SubjectTopic
    // =========================================================

    [HttpGet]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Examiner,Moderator")]
    public async Task<IActionResult> GetAll(
        [FromQuery] Guid? programmeId,
        [FromQuery] string? status,
        [FromQuery] string? difficultyLevel,
        [FromQuery] bool? isActive,
        [FromQuery] string? search,
        CancellationToken ct)
    {
        var query =
            db.CaosceQuestions
                .AsNoTracking()
                .AsQueryable();

        if (programmeId.HasValue)
        {
            query =
                query.Where(x =>
                    x.ProgrammeId ==
                    programmeId.Value);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            var normalizedStatus =
                NormalizeStatus(status);

            if (normalizedStatus is null)
            {
                return BadRequest(
                    "Status must be Draft, Approved or Retired.");
            }

            query =
                query.Where(x =>
                    x.Status ==
                    normalizedStatus);
        }

        if (!string.IsNullOrWhiteSpace(
                difficultyLevel))
        {
            var normalizedDifficulty =
                NormalizeDifficultyLevel(
                    difficultyLevel);

            if (normalizedDifficulty is null)
            {
                return BadRequest(
                    "Difficulty level must be Easy, Moderate or Difficult.");
            }

            query =
                query.Where(x =>
                    x.DifficultyLevel ==
                    normalizedDifficulty);
        }

        if (isActive.HasValue)
        {
            query =
                query.Where(x =>
                    x.IsActive ==
                    isActive.Value);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var searchValue =
                search.Trim();

            query =
                query.Where(x =>
                    x.QuestionText.Contains(
                        searchValue));
        }

        var questions =
            await query
                .OrderBy(x =>
                    x.Programme.Name)
                .ThenByDescending(x =>
                    x.CreatedAtUtc)
                .Select(x => new
                {
                    x.Id,

                    x.ProgrammeId,

                    ProgrammeName =
                        x.Programme.Name,

                    ProgrammeCode =
                        x.Programme.Code,

                    x.QuestionText,

                    x.QuestionType,

                    x.DifficultyLevel,

                    x.MaximumMark,

                    x.Status,

                    x.Explanation,

                    x.IsActive,

                    OptionCount =
                        x.Options.Count,

                    CorrectOptionCount =
                        x.Options.Count(o =>
                            o.IsCorrect),

                    StationUsageCount =
                        x.StationQuestions.Count,

                    AnswerCount =
                        x.Answers.Count,

                    x.CreatedAtUtc,

                    x.UpdatedAtUtc
                })
                .ToListAsync(ct);

        return Ok(questions);
    }

    // =========================================================
    // GET ONE CAOSCE QUESTION
    //
    // GET /api/caosce-questions/{id}
    // =========================================================

    [HttpGet("{id:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Examiner,Moderator")]
    public async Task<IActionResult> GetById(
        Guid id,
        CancellationToken ct)
    {
        var question =
            await db.CaosceQuestions
                .AsNoTracking()
                .Where(x =>
                    x.Id == id)
                .Select(x => new
                {
                    x.Id,

                    x.ProgrammeId,

                    ProgrammeName =
                        x.Programme.Name,

                    ProgrammeCode =
                        x.Programme.Code,

                    x.QuestionText,

                    x.QuestionType,

                    x.DifficultyLevel,

                    x.MaximumMark,

                    x.Status,

                    x.Explanation,

                    x.IsActive,

                    Options =
                        x.Options
                            .OrderBy(o =>
                                o.DisplayOrder)
                            .Select(o => new
                            {
                                o.Id,

                                o.OptionText,

                                o.IsCorrect,

                                o.DisplayOrder,

                                o.CreatedAtUtc,

                                o.UpdatedAtUtc
                            })
                            .ToList(),

                    UsedInStations =
                        x.StationQuestions
                            .Select(s => new
                            {
                                StationQuestionId =
                                    s.Id,

                                s.CaosceStationId,

                                StationNumber =
                                    s.CaosceStation
                                        .StationNumber,

                                StationCode =
                                    s.CaosceStation
                                        .StationCode,

                                StationName =
                                    s.CaosceStation
                                        .Name,

                                ExaminationId =
                                    s.CaosceStation
                                        .CaosceExaminationId,

                                ExaminationName =
                                    s.CaosceStation
                                        .CaosceExamination
                                        .Name,

                                ExaminationCode =
                                    s.CaosceStation
                                        .CaosceExamination
                                        .Code,

                                ExaminationStatus =
                                    s.CaosceStation
                                        .CaosceExamination
                                        .Status
                            })
                            .ToList(),

                    AnswerCount =
                        x.Answers.Count,

                    x.CreatedAtUtc,

                    x.UpdatedAtUtc
                })
                .SingleOrDefaultAsync(ct);

        if (question is null)
        {
            return NotFound(
                "CAOSCE question was not found.");
        }

        return Ok(question);
    }

    // =========================================================
    // CREATE CAOSCE QUESTION
    //
    // POST /api/caosce-questions
    //
    // Questions start as Draft.
    //
    // CAOSCE questions belong directly to Programme.
    // They are NOT based on SubjectTopic.
    // =========================================================

    [HttpPost]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Create(
        CreateCaosceQuestionRequest request,
        CancellationToken ct)
    {
        if (request.ProgrammeId ==
            Guid.Empty)
        {
            return BadRequest(
                "Programme is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.QuestionText))
        {
            return BadRequest(
                "Question text is required.");
        }

        var programmeExists =
            await db.Programmes
                .AsNoTracking()
                .AnyAsync(
                    x =>
                        x.Id ==
                            request.ProgrammeId &&
                        x.IsActive,
                    ct);

        if (!programmeExists)
        {
            return BadRequest(
                "Programme was not found or is inactive.");
        }

        var questionType =
            NormalizeQuestionType(
                request.QuestionType);

        if (questionType is null)
        {
            return BadRequest(
                "Question type must be SingleChoice.");
        }

        var difficultyLevel =
            NormalizeDifficultyLevel(
                request.DifficultyLevel);

        if (difficultyLevel is null)
        {
            return BadRequest(
                "Difficulty level must be Easy, Moderate or Difficult.");
        }

        if (request.MaximumMark <= 0)
        {
            return BadRequest(
                "Maximum mark must be greater than zero.");
        }

        var question =
            new CaosceQuestion
            {
                ProgrammeId =
                    request.ProgrammeId,

                QuestionText =
                    request.QuestionText.Trim(),

                QuestionType =
                    questionType,

                DifficultyLevel =
                    difficultyLevel,

                MaximumMark =
                    request.MaximumMark,

                Explanation =
                    CleanOptional(
                        request.Explanation),

                Status =
                    "Draft",

                IsActive =
                    true
            };

        db.CaosceQuestions.Add(
            question);

        await db.SaveChangesAsync(ct);

        return CreatedAtAction(
            nameof(GetById),
            new
            {
                id = question.Id
            },
            new
            {
                question.Id,

                question.ProgrammeId,

                question.QuestionText,

                question.QuestionType,

                question.DifficultyLevel,

                question.MaximumMark,

                question.Explanation,

                question.Status,

                question.IsActive,

                question.CreatedAtUtc,

                Message =
                    "CAOSCE question created successfully."
            });
    }

    // =========================================================
    // UPDATE CAOSCE QUESTION
    //
    // PUT /api/caosce-questions/{id}
    //
    // Only Draft questions may be edited.
    //
    // Once candidate answers exist, the question content
    // must not be changed.
    // =========================================================

    [HttpPut("{id:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Update(
        Guid id,
        UpdateCaosceQuestionRequest request,
        CancellationToken ct)
    {
        var question =
            await db.CaosceQuestions
                .Include(x =>
                    x.Answers)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == id,
                    ct);

        if (question is null)
        {
            return NotFound(
                "CAOSCE question was not found.");
        }

        if (!IsDraft(
                question.Status))
        {
            return Conflict(
                "Only a Draft CAOSCE question can be edited.");
        }

        if (question.Answers.Any())
        {
            return Conflict(
                "This CAOSCE question cannot be edited because candidate answers already exist.");
        }

        if (request.ProgrammeId ==
            Guid.Empty)
        {
            return BadRequest(
                "Programme is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.QuestionText))
        {
            return BadRequest(
                "Question text is required.");
        }

        var programmeExists =
            await db.Programmes
                .AsNoTracking()
                .AnyAsync(
                    x =>
                        x.Id ==
                            request.ProgrammeId &&
                        x.IsActive,
                    ct);

        if (!programmeExists)
        {
            return BadRequest(
                "Programme was not found or is inactive.");
        }

        var questionType =
            NormalizeQuestionType(
                request.QuestionType);

        if (questionType is null)
        {
            return BadRequest(
                "Question type must be SingleChoice.");
        }

        var difficultyLevel =
            NormalizeDifficultyLevel(
                request.DifficultyLevel);

        if (difficultyLevel is null)
        {
            return BadRequest(
                "Difficulty level must be Easy, Moderate or Difficult.");
        }

        if (request.MaximumMark <= 0)
        {
            return BadRequest(
                "Maximum mark must be greater than zero.");
        }

        question.ProgrammeId =
            request.ProgrammeId;

        question.QuestionText =
            request.QuestionText.Trim();

        question.QuestionType =
            questionType;

        question.DifficultyLevel =
            difficultyLevel;

        question.MaximumMark =
            request.MaximumMark;

        question.Explanation =
            CleanOptional(
                request.Explanation);

        question.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            question.Id,

            question.ProgrammeId,

            question.QuestionText,

            question.QuestionType,

            question.DifficultyLevel,

            question.MaximumMark,

            question.Explanation,

            question.Status,

            question.IsActive,

            question.UpdatedAtUtc,

            Message =
                "CAOSCE question updated successfully."
        });
    }

    // =========================================================
    // ADD OPTION
    //
    // POST /api/caosce-questions/{id}/options
    //
    // Options may only be configured while question is Draft.
    // =========================================================

    [HttpPost("{id:guid}/options")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> AddOption(
        Guid id,
        CreateCaosceQuestionOptionRequest request,
        CancellationToken ct)
    {
        var question =
            await db.CaosceQuestions
                .Include(x =>
                    x.Options)
                .Include(x =>
                    x.Answers)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == id,
                    ct);

        if (question is null)
        {
            return NotFound(
                "CAOSCE question was not found.");
        }

        if (!IsDraft(
                question.Status))
        {
            return Conflict(
                "Options can only be configured while the CAOSCE question is Draft.");
        }

        if (question.Answers.Any())
        {
            return Conflict(
                "Options cannot be changed because candidate answers already exist.");
        }

        if (string.IsNullOrWhiteSpace(
                request.OptionText))
        {
            return BadRequest(
                "Option text is required.");
        }

        var displayOrder =
            request.DisplayOrder > 0
                ? request.DisplayOrder
                : question.Options.Count + 1;

        var duplicateOrder =
            question.Options.Any(x =>
                x.DisplayOrder ==
                displayOrder);

        if (duplicateOrder)
        {
            return Conflict(
                $"Display order {displayOrder} is already being used by another option.");
        }

        // -----------------------------------------------------
        // SINGLE CHOICE RULE
        //
        // A SingleChoice question can only have one
        // correct answer.
        // -----------------------------------------------------

        if (request.IsCorrect &&
            question.Options.Any(x =>
                x.IsCorrect))
        {
            return Conflict(
                "A SingleChoice CAOSCE question can only have one correct option.");
        }

        var option =
            new CaosceQuestionOption
            {
                CaosceQuestionId =
                    question.Id,

                OptionText =
                    request.OptionText.Trim(),

                IsCorrect =
                    request.IsCorrect,

                DisplayOrder =
                    displayOrder
            };

        db.CaosceQuestionOptions.Add(
            option);

        question.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            option.Id,

            CaosceQuestionId =
                option.CaosceQuestionId,

            option.OptionText,

            option.IsCorrect,

            option.DisplayOrder,

            option.CreatedAtUtc,

            Message =
                "CAOSCE question option created successfully."
        });
    }

    // =========================================================
    // UPDATE OPTION
    //
    // PUT
    // /api/caosce-questions/{questionId}/options/{optionId}
    // =========================================================

    [HttpPut(
        "{questionId:guid}/options/{optionId:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> UpdateOption(
        Guid questionId,
        Guid optionId,
        UpdateCaosceQuestionOptionRequest request,
        CancellationToken ct)
    {
        var question =
            await db.CaosceQuestions
                .Include(x =>
                    x.Options)
                .Include(x =>
                    x.Answers)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        questionId,
                    ct);

        if (question is null)
        {
            return NotFound(
                "CAOSCE question was not found.");
        }

        if (!IsDraft(
                question.Status))
        {
            return Conflict(
                "Options can only be changed while the CAOSCE question is Draft.");
        }

        if (question.Answers.Any())
        {
            return Conflict(
                "Options cannot be changed because candidate answers already exist.");
        }

        var option =
            question.Options
                .SingleOrDefault(x =>
                    x.Id ==
                    optionId);

        if (option is null)
        {
            return NotFound(
                "CAOSCE question option was not found.");
        }

        if (string.IsNullOrWhiteSpace(
                request.OptionText))
        {
            return BadRequest(
                "Option text is required.");
        }

        if (request.DisplayOrder <= 0)
        {
            return BadRequest(
                "Display order must be greater than zero.");
        }

        var duplicateOrder =
            question.Options.Any(x =>
                x.Id !=
                    optionId &&
                x.DisplayOrder ==
                    request.DisplayOrder);

        if (duplicateOrder)
        {
            return Conflict(
                $"Display order {request.DisplayOrder} is already being used by another option.");
        }

        if (request.IsCorrect)
        {
            var anotherCorrectOption =
                question.Options.Any(x =>
                    x.Id !=
                        optionId &&
                    x.IsCorrect);

            if (anotherCorrectOption)
            {
                return Conflict(
                    "A SingleChoice CAOSCE question can only have one correct option.");
            }
        }

        option.OptionText =
            request.OptionText.Trim();

        option.IsCorrect =
            request.IsCorrect;

        option.DisplayOrder =
            request.DisplayOrder;

        option.UpdatedAtUtc =
            DateTime.UtcNow;

        question.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            option.Id,

            CaosceQuestionId =
                option.CaosceQuestionId,

            option.OptionText,

            option.IsCorrect,

            option.DisplayOrder,

            option.UpdatedAtUtc,

            Message =
                "CAOSCE question option updated successfully."
        });
    }

    // =========================================================
    // DELETE OPTION
    //
    // DELETE
    // /api/caosce-questions/{questionId}/options/{optionId}
    // =========================================================

    [HttpDelete(
        "{questionId:guid}/options/{optionId:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> DeleteOption(
        Guid questionId,
        Guid optionId,
        CancellationToken ct)
    {
        var question =
            await db.CaosceQuestions
                .Include(x =>
                    x.Options)
                .Include(x =>
                    x.Answers)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        questionId,
                    ct);

        if (question is null)
        {
            return NotFound(
                "CAOSCE question was not found.");
        }

        if (!IsDraft(
                question.Status))
        {
            return Conflict(
                "Options can only be deleted while the CAOSCE question is Draft.");
        }

        if (question.Answers.Any())
        {
            return Conflict(
                "Options cannot be deleted because candidate answers already exist.");
        }

        var option =
            question.Options
                .SingleOrDefault(x =>
                    x.Id ==
                    optionId);

        if (option is null)
        {
            return NotFound(
                "CAOSCE question option was not found.");
        }

        var selectedAnswerExists =
            await db.CaosceQuestionAnswers
                .AsNoTracking()
                .AnyAsync(
                    x =>
                        x.SelectedOptionId ==
                        option.Id,
                    ct);

        if (selectedAnswerExists)
        {
            return Conflict(
                "This option cannot be deleted because it has already been selected in a candidate answer.");
        }

        db.CaosceQuestionOptions.Remove(
            option);

        question.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            option.Id,

            Message =
                "CAOSCE question option deleted successfully."
        });
    }

    // =========================================================
    // APPROVE QUESTION
    //
    // PATCH /api/caosce-questions/{id}/approve
    //
    // REQUIREMENTS:
    //
    // - Must be Draft
    // - Must be active
    // - Must have at least two options
    // - Must have exactly one correct option
    // - MaximumMark must be > 0
    // =========================================================

    [HttpPatch("{id:guid}/approve")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Moderator")]
    public async Task<IActionResult> Approve(
        Guid id,
        CancellationToken ct)
    {
        var question =
            await db.CaosceQuestions
                .Include(x =>
                    x.Options)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == id,
                    ct);

        if (question is null)
        {
            return NotFound(
                "CAOSCE question was not found.");
        }

        if (!IsDraft(
                question.Status))
        {
            return Conflict(
                $"Only a Draft CAOSCE question can be approved. Current status is '{question.Status}'.");
        }

        if (!question.IsActive)
        {
            return Conflict(
                "An inactive CAOSCE question cannot be approved.");
        }

        if (string.IsNullOrWhiteSpace(
                question.QuestionText))
        {
            return Conflict(
                "The CAOSCE question does not have valid question text.");
        }

        if (question.MaximumMark <= 0)
        {
            return Conflict(
                "The CAOSCE question must have a maximum mark greater than zero.");
        }

        if (!string.Equals(
                question.QuestionType,
                "SingleChoice",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Only SingleChoice CAOSCE questions are currently supported.");
        }

        if (question.Options.Count < 2)
        {
            return Conflict(
                "A CAOSCE SingleChoice question must contain at least two options before approval.");
        }

        var correctOptions =
            question.Options.Count(x =>
                x.IsCorrect);

        if (correctOptions != 1)
        {
            return Conflict(new
            {
                message =
                    "A CAOSCE SingleChoice question must contain exactly one correct option before approval.",

                correctOptionCount =
                    correctOptions
            });
        }

        var duplicateDisplayOrders =
            question.Options
                .GroupBy(x =>
                    x.DisplayOrder)
                .Where(x =>
                    x.Count() > 1)
                .Select(x =>
                    x.Key)
                .ToList();

        if (duplicateDisplayOrders.Count > 0)
        {
            return Conflict(new
            {
                message =
                    "CAOSCE question options contain duplicate display orders.",

                displayOrders =
                    duplicateDisplayOrders
            });
        }

        if (question.Options.Any(x =>
                x.DisplayOrder <= 0))
        {
            return Conflict(
                "All CAOSCE question options must have a display order greater than zero.");
        }

        question.Status =
            "Approved";

        question.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            question.Id,

            question.QuestionText,

            question.Status,

            question.IsActive,

            OptionCount =
                question.Options.Count,

            CorrectOptionCount =
                correctOptions,

            question.UpdatedAtUtc,

            Message =
                "CAOSCE question approved successfully."
        });
    }

    // =========================================================
    // RETURN APPROVED QUESTION TO DRAFT
    //
    // PATCH /api/caosce-questions/{id}/return-to-draft
    //
    // Only allowed when:
    // - no candidate answers exist
    // - question is not being used by an Active/Closed exam
    // =========================================================

    [HttpPatch("{id:guid}/return-to-draft")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Moderator")]
    public async Task<IActionResult> ReturnToDraft(
        Guid id,
        CancellationToken ct)
    {
        var question =
            await db.CaosceQuestions
                .Include(x =>
                    x.Answers)
                .Include(x =>
                    x.StationQuestions)
                    .ThenInclude(x =>
                        x.CaosceStation)
                            .ThenInclude(x =>
                                x.CaosceExamination)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == id,
                    ct);

        if (question is null)
        {
            return NotFound(
                "CAOSCE question was not found.");
        }

        if (!string.Equals(
                question.Status,
                "Approved",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "Only an Approved CAOSCE question can be returned to Draft.");
        }

        if (question.Answers.Any())
        {
            return Conflict(
                "This CAOSCE question cannot be returned to Draft because candidate answers already exist.");
        }

        var usedByLockedExamination =
            question.StationQuestions.Any(x =>
                !string.Equals(
                    x.CaosceStation
                        .CaosceExamination
                        .Status,
                    "Draft",
                    StringComparison.OrdinalIgnoreCase));

        if (usedByLockedExamination)
        {
            return Conflict(
                "This CAOSCE question cannot be returned to Draft because it is being used by an Active or Closed CAOSCE examination.");
        }

        question.Status =
            "Draft";

        question.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            question.Id,

            question.Status,

            question.UpdatedAtUtc,

            Message =
                "CAOSCE question returned to Draft successfully."
        });
    }

    // =========================================================
    // DEACTIVATE QUESTION
    //
    // PATCH /api/caosce-questions/{id}/deactivate
    //
    // An inactive question remains in historical data,
    // but cannot be attached to new stations.
    // =========================================================

    [HttpPatch("{id:guid}/deactivate")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Deactivate(
        Guid id,
        CancellationToken ct)
    {
        var question =
            await db.CaosceQuestions
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == id,
                    ct);

        if (question is null)
        {
            return NotFound(
                "CAOSCE question was not found.");
        }

        if (!question.IsActive)
        {
            return Conflict(
                "The CAOSCE question is already inactive.");
        }

        var usedByActiveExamination =
            await db.CaosceStationQuestions
                .AsNoTracking()
                .AnyAsync(
                    x =>
                        x.CaosceQuestionId ==
                            question.Id &&
                        x.CaosceStation
                            .CaosceExamination
                            .Status ==
                            "Active",
                    ct);

        if (usedByActiveExamination)
        {
            return Conflict(
                "The CAOSCE question cannot be deactivated while it is being used by an Active CAOSCE examination.");
        }

        question.IsActive =
            false;

        question.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            question.Id,

            question.Status,

            question.IsActive,

            question.UpdatedAtUtc,

            Message =
                "CAOSCE question deactivated successfully."
        });
    }

    // =========================================================
    // REACTIVATE QUESTION
    //
    // PATCH /api/caosce-questions/{id}/reactivate
    // =========================================================

    [HttpPatch("{id:guid}/reactivate")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Reactivate(
        Guid id,
        CancellationToken ct)
    {
        var question =
            await db.CaosceQuestions
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == id,
                    ct);

        if (question is null)
        {
            return NotFound(
                "CAOSCE question was not found.");
        }

        if (question.IsActive)
        {
            return Conflict(
                "The CAOSCE question is already active.");
        }

        question.IsActive =
            true;

        question.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            question.Id,

            question.Status,

            question.IsActive,

            question.UpdatedAtUtc,

            Message =
                "CAOSCE question reactivated successfully."
        });
    }

    // =========================================================
    // RETIRE QUESTION
    //
    // PATCH /api/caosce-questions/{id}/retire
    //
    // Retiring preserves historical data.
    // =========================================================

    [HttpPatch("{id:guid}/retire")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Retire(
        Guid id,
        CancellationToken ct)
    {
        var question =
            await db.CaosceQuestions
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == id,
                    ct);

        if (question is null)
        {
            return NotFound(
                "CAOSCE question was not found.");
        }

        if (string.Equals(
                question.Status,
                "Retired",
                StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(
                "The CAOSCE question is already retired.");
        }

        var usedByActiveExamination =
            await db.CaosceStationQuestions
                .AsNoTracking()
                .AnyAsync(
                    x =>
                        x.CaosceQuestionId ==
                            question.Id &&
                        x.CaosceStation
                            .CaosceExamination
                            .Status ==
                            "Active",
                    ct);

        if (usedByActiveExamination)
        {
            return Conflict(
                "The CAOSCE question cannot be retired while it is being used by an Active CAOSCE examination.");
        }

        question.Status =
            "Retired";

        question.IsActive =
            false;

        question.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            question.Id,

            question.Status,

            question.IsActive,

            question.UpdatedAtUtc,

            Message =
                "CAOSCE question retired successfully."
        });
    }

    // =========================================================
    // DELETE QUESTION
    //
    // DELETE /api/caosce-questions/{id}
    //
    // Hard deletion is allowed only for an unused Draft
    // question.
    //
    // Historical questions should be retired instead.
    // =========================================================

    [HttpDelete("{id:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Delete(
        Guid id,
        CancellationToken ct)
    {
        var question =
            await db.CaosceQuestions
                .Include(x =>
                    x.Options)
                .Include(x =>
                    x.StationQuestions)
                .Include(x =>
                    x.Answers)
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == id,
                    ct);

        if (question is null)
        {
            return NotFound(
                "CAOSCE question was not found.");
        }

        if (!IsDraft(
                question.Status))
        {
            return Conflict(
                "Only a Draft CAOSCE question can be permanently deleted.");
        }

        if (question.StationQuestions.Any())
        {
            return Conflict(
                "The CAOSCE question cannot be deleted because it has already been attached to a station.");
        }

        if (question.Answers.Any())
        {
            return Conflict(
                "The CAOSCE question cannot be deleted because candidate answers already exist.");
        }

        db.CaosceQuestions.Remove(
            question);

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            question.Id,

            Message =
                "CAOSCE question deleted successfully."
        });
    }

    // =========================================================
    // HELPERS
    // =========================================================

    private static bool IsDraft(
        string status)
    {
        return string.Equals(
            status,
            "Draft",
            StringComparison.OrdinalIgnoreCase);
    }

    private static string? NormalizeQuestionType(
        string? value)
    {
        if (string.IsNullOrWhiteSpace(
                value))
        {
            return "SingleChoice";
        }

        if (value.Equals(
                "SingleChoice",
                StringComparison.OrdinalIgnoreCase))
        {
            return "SingleChoice";
        }

        return null;
    }

    private static string? NormalizeDifficultyLevel(
        string? value)
    {
        if (string.IsNullOrWhiteSpace(
                value))
        {
            return "Moderate";
        }

        if (value.Equals(
                "Easy",
                StringComparison.OrdinalIgnoreCase))
        {
            return "Easy";
        }

        if (value.Equals(
                "Moderate",
                StringComparison.OrdinalIgnoreCase))
        {
            return "Moderate";
        }

        if (value.Equals(
                "Difficult",
                StringComparison.OrdinalIgnoreCase))
        {
            return "Difficult";
        }

        return null;
    }

    private static string? NormalizeStatus(
        string? value)
    {
        if (string.IsNullOrWhiteSpace(
                value))
        {
            return null;
        }

        if (value.Equals(
                "Draft",
                StringComparison.OrdinalIgnoreCase))
        {
            return "Draft";
        }

        if (value.Equals(
                "Approved",
                StringComparison.OrdinalIgnoreCase))
        {
            return "Approved";
        }

        if (value.Equals(
                "Retired",
                StringComparison.OrdinalIgnoreCase))
        {
            return "Retired";
        }

        return null;
    }

    private static string? CleanOptional(
        string? value)
    {
        return string.IsNullOrWhiteSpace(
                value)
            ? null
            : value.Trim();
    }
}

// =============================================================
// REQUEST MODELS
// =============================================================

public sealed class CreateCaosceQuestionRequest
{
    public Guid ProgrammeId { get; set; }

    public string QuestionText { get; set; }
        = string.Empty;

    public string QuestionType { get; set; }
        = "SingleChoice";

    public string DifficultyLevel { get; set; }
        = "Moderate";

    public decimal MaximumMark { get; set; }
        = 1;

    public string? Explanation { get; set; }
}

public sealed class UpdateCaosceQuestionRequest
{
    public Guid ProgrammeId { get; set; }

    public string QuestionText { get; set; }
        = string.Empty;

    public string QuestionType { get; set; }
        = "SingleChoice";

    public string DifficultyLevel { get; set; }
        = "Moderate";

    public decimal MaximumMark { get; set; }
        = 1;

    public string? Explanation { get; set; }
}

public sealed class CreateCaosceQuestionOptionRequest
{
    public string OptionText { get; set; }
        = string.Empty;

    public bool IsCorrect { get; set; }

    public int DisplayOrder { get; set; }
}

public sealed class UpdateCaosceQuestionOptionRequest
{
    public string OptionText { get; set; }
        = string.Empty;

    public bool IsCorrect { get; set; }

    public int DisplayOrder { get; set; }
}
using System.Globalization;
using System.Text;
using ClosedXML.Excel;
using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/questions")]
[Authorize]
public sealed class QuestionsController(
    ExamGuruDbContext db) : ControllerBase
{
    // =========================================================
    // GET ALL QUESTIONS
    // =========================================================

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] Guid? subjectId,
        [FromQuery] Guid? topicId,
        CancellationToken ct)
    {
        var query = db.Questions
            .AsNoTracking()
            .AsQueryable();

        if (subjectId.HasValue)
        {
            query = query.Where(
                x => x.SubjectId == subjectId.Value);
        }

        if (topicId.HasValue)
        {
            query = query.Where(
                x => x.SubjectTopicId == topicId.Value);
        }

        var questions = await query
            .OrderByDescending(x => x.CreatedAtUtc)
            .Select(x => new
            {
                x.Id,
                x.SubjectId,
                x.SubjectTopicId,
                x.QuestionText,
                x.QuestionType,
                x.DifficultyLevel,
                x.MaximumMark,
                x.Status,
                x.Explanation,
                x.IsActive,
                x.CreatedAtUtc,
                x.UpdatedAtUtc,

                Options = x.Options
                    .OrderBy(option =>
                        option.DisplayOrder)
                    .Select(option => new
                    {
                        option.Id,
                        option.OptionText,
                        option.IsCorrect,
                        option.DisplayOrder
                    })
                    .ToList()
            })
            .ToListAsync(ct);

        return Ok(questions);
    }

    // =========================================================
    // GET ONE QUESTION
    // =========================================================

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(
        Guid id,
        CancellationToken ct)
    {
        var question = await db.Questions
            .AsNoTracking()
            .Where(x => x.Id == id)
            .Select(x => new
            {
                x.Id,
                x.SubjectId,
                x.SubjectTopicId,
                x.QuestionText,
                x.QuestionType,
                x.DifficultyLevel,
                x.MaximumMark,
                x.Status,
                x.Explanation,
                x.IsActive,
                x.CreatedAtUtc,
                x.UpdatedAtUtc,

                Options = x.Options
                    .OrderBy(option =>
                        option.DisplayOrder)
                    .Select(option => new
                    {
                        option.Id,
                        option.OptionText,
                        option.IsCorrect,
                        option.DisplayOrder
                    })
                    .ToList()
            })
            .SingleOrDefaultAsync(ct);

        if (question is null)
        {
            return NotFound(
                "Question was not found.");
        }

        return Ok(question);
    }

    // =========================================================
    // CREATE ONE QUESTION
    // =========================================================

    [HttpPost]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator,QuestionManager")]
    public async Task<IActionResult> Create(
        CreateQuestionRequest request,
        CancellationToken ct)
    {
        var validationResult =
            await ValidateQuestionRequest(
                request.SubjectId,
                request.SubjectTopicId,
                request.QuestionText,
                request.QuestionType,
                request.MaximumMark,
                request.Options,
                ct);

        if (validationResult is not null)
        {
            return validationResult;
        }

        var question =
            new Question
            {
                SubjectId =
                    request.SubjectId,

                SubjectTopicId =
                    request.SubjectTopicId,

                QuestionText =
                    request.QuestionText.Trim(),

                QuestionType =
                    NormalizeQuestionType(
                        request.QuestionType),

                DifficultyLevel =
                    NormalizeDifficulty(
                        request.DifficultyLevel),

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

        foreach (
            var option in request.Options
                .OrderBy(x =>
                    x.DisplayOrder))
        {
            question.Options.Add(
                new QuestionOption
                {
                    OptionText =
                        option.OptionText.Trim(),

                    IsCorrect =
                        option.IsCorrect,

                    DisplayOrder =
                        option.DisplayOrder
                });
        }

        db.Questions.Add(question);

        await db.SaveChangesAsync(ct);

        return CreatedAtAction(
            nameof(GetById),
            new
            {
                id = question.Id
            },
            CreateQuestionResponse(
                question));
    }

    // =========================================================
    // UPDATE QUESTION
    // =========================================================

    [HttpPut("{id:guid}")]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator,QuestionManager")]
    public async Task<IActionResult> Update(
        Guid id,
        UpdateQuestionRequest request,
        CancellationToken ct)
    {
        var question =
            await db.Questions
                .Include(x => x.Options)
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (question is null)
        {
            return NotFound(
                "Question was not found.");
        }

        var editable =
            question.Status.Equals(
                "Draft",
                StringComparison.OrdinalIgnoreCase) ||
            question.Status.Equals(
                "ReturnedForCorrection",
                StringComparison.OrdinalIgnoreCase);

        if (!editable)
        {
            return Conflict(
                "Only draft questions or questions returned for correction can be edited.");
        }

        var validationResult =
            await ValidateQuestionRequest(
                request.SubjectId,
                request.SubjectTopicId,
                request.QuestionText,
                request.QuestionType,
                request.MaximumMark,
                request.Options,
                ct);

        if (validationResult is not null)
        {
            return validationResult;
        }

        question.SubjectId =
            request.SubjectId;

        question.SubjectTopicId =
            request.SubjectTopicId;

        question.QuestionText =
            request.QuestionText.Trim();

        question.QuestionType =
            NormalizeQuestionType(
                request.QuestionType);

        question.DifficultyLevel =
            NormalizeDifficulty(
                request.DifficultyLevel);

        question.MaximumMark =
            request.MaximumMark;

        question.Explanation =
            CleanOptional(
                request.Explanation);

        question.IsActive =
            request.IsActive;

        question.UpdatedAtUtc =
            DateTime.UtcNow;

        db.QuestionOptions.RemoveRange(
            question.Options);

        question.Options.Clear();

        foreach (
            var option in request.Options
                .OrderBy(x =>
                    x.DisplayOrder))
        {
            question.Options.Add(
                new QuestionOption
                {
                    QuestionId =
                        question.Id,

                    OptionText =
                        option.OptionText.Trim(),

                    IsCorrect =
                        option.IsCorrect,

                    DisplayOrder =
                        option.DisplayOrder
                });
        }

        await db.SaveChangesAsync(ct);

        return Ok(
            CreateQuestionResponse(
                question));
    }

    // =========================================================
    // BULK IMPORT QUESTIONS
    //
    // POST /api/questions/import
    //
    // Supports:
    // - .xlsx
    // - .csv
    //
    // Required columns:
    // Subject Code
    // Topic Code
    // Question Text
    // Question Type
    // Difficulty Level
    // Maximum Mark
    // Option A
    // Option B
    // Correct Answer
    //
    // Optional:
    // Option C - H
    // Explanation
    // =========================================================

    [HttpPost("import")]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator,QuestionManager")]
    [RequestSizeLimit(20_000_000)]
    public async Task<IActionResult> Import(
        IFormFile file,
        CancellationToken ct)
    {
        if (file is null ||
            file.Length == 0)
        {
            return BadRequest(new
            {
                message =
                    "Select a CSV or Excel question import file."
            });
        }

        var extension =
            Path.GetExtension(
                    file.FileName)
                .ToLowerInvariant();

        if (extension != ".xlsx" &&
            extension != ".csv")
        {
            return BadRequest(new
            {
                message =
                    "Only .xlsx and .csv files are supported."
            });
        }

        // -----------------------------------------------------
        // READ IMPORT FILE
        // -----------------------------------------------------

        List<QuestionImportRow> rows;

        try
        {
            using var stream =
                file.OpenReadStream();

            rows =
                extension == ".xlsx"
                    ? ReadExcelRows(
                        stream)
                    : ReadCsvRows(
                        stream);
        }
        catch (Exception ex)
        {
            return BadRequest(new
            {
                message =
                    "The question import file could not be read.",

                detail =
                    ex.Message
            });
        }

        if (rows.Count == 0)
        {
            return BadRequest(new
            {
                message =
                    "The question import file does not contain any question records."
            });
        }

        if (rows.Count > 10_000)
        {
            return BadRequest(new
            {
                message =
                    "A maximum of 10,000 questions can be imported in one file."
            });
        }

        // -----------------------------------------------------
        // LOAD SUBJECTS AND TOPICS ONCE
        // -----------------------------------------------------

        var subjects =
            await db.Subjects
                .AsNoTracking()
                .Where(x =>
                    x.IsActive)
                .ToListAsync(ct);

        var topics =
            await db.SubjectTopics
                .AsNoTracking()
                .Where(x =>
                    x.IsActive)
                .ToListAsync(ct);

        var imported =
            new List<QuestionImportSuccess>();

        var rejected =
            new List<QuestionImportFailure>();

        // -----------------------------------------------------
        // PROCESS ROWS
        // -----------------------------------------------------

        foreach (var row in rows)
        {
            var errors =
                new List<string>();

            var subjectCode =
                row.SubjectCode
                    .Trim();

            var topicCode =
                row.TopicCode
                    .Trim();

            var questionText =
                row.QuestionText
                    .Trim();

            var questionType =
                NormalizeQuestionType(
                    row.QuestionType);

            var difficultyLevel =
                NormalizeDifficulty(
                    row.DifficultyLevel);

            // -------------------------------------------------
            // REQUIRED FIELDS
            // -------------------------------------------------

            if (string.IsNullOrWhiteSpace(
                    subjectCode))
            {
                errors.Add(
                    "Subject code is required.");
            }

            if (string.IsNullOrWhiteSpace(
                    topicCode))
            {
                errors.Add(
                    "Topic code is required.");
            }

            if (string.IsNullOrWhiteSpace(
                    questionText))
            {
                errors.Add(
                    "Question text is required.");
            }

            if (string.IsNullOrWhiteSpace(
                    row.QuestionType))
            {
                errors.Add(
                    "Question type is required.");
            }

            if (string.IsNullOrWhiteSpace(
                    row.DifficultyLevel))
            {
                errors.Add(
                    "Difficulty level is required.");
            }

            if (row.MaximumMark <= 0)
            {
                errors.Add(
                    "Maximum mark must be greater than zero.");
            }

            // -------------------------------------------------
            // QUESTION TYPE
            // -------------------------------------------------

            if (
                questionType != "SingleChoice" &&
                questionType != "MultipleResponse")
            {
                errors.Add(
                    "Question type must be SingleChoice or MultipleResponse.");
            }

            // -------------------------------------------------
            // DIFFICULTY
            // -------------------------------------------------

            if (
                difficultyLevel != "Easy" &&
                difficultyLevel != "Moderate" &&
                difficultyLevel != "Difficult")
            {
                errors.Add(
                    "Difficulty level must be Easy, Moderate or Difficult.");
            }

            // -------------------------------------------------
            // SUBJECT
            // -------------------------------------------------

            Subject? subject =
                null;

            if (!string.IsNullOrWhiteSpace(
                    subjectCode))
            {
                subject =
                    subjects.FirstOrDefault(
                        x =>
                            string.Equals(
                                x.Code.Trim(),
                                subjectCode,
                                StringComparison.OrdinalIgnoreCase));

                if (subject is null)
                {
                    errors.Add(
                        $"Subject code '{subjectCode}' was not found or is inactive.");
                }
            }

            // -------------------------------------------------
            // TOPIC
            // -------------------------------------------------

            SubjectTopic? topic =
                null;

            if (
                subject is not null &&
                !string.IsNullOrWhiteSpace(
                    topicCode))
            {
                topic =
                    topics.FirstOrDefault(
                        x =>
                            x.SubjectId ==
                                subject.Id &&
                            string.Equals(
                                x.TopicCode.Trim(),
                                topicCode,
                                StringComparison.OrdinalIgnoreCase));

                if (topic is null)
                {
                    errors.Add(
                        $"Topic code '{topicCode}' was not found under subject '{subjectCode}' or is inactive.");
                }
            }

            // -------------------------------------------------
            // OPTIONS
            // -------------------------------------------------

            var optionTexts =
                new[]
                {
                    row.OptionA,
                    row.OptionB,
                    row.OptionC,
                    row.OptionD,
                    row.OptionE,
                    row.OptionF,
                    row.OptionG,
                    row.OptionH
                };

            var populatedOptions =
                optionTexts
                    .Select(
                        (text, index) =>
                            new
                            {
                                Letter =
                                    ((char)(
                                        'A' +
                                        index))
                                    .ToString(),

                                Text =
                                    text?.Trim()
                                    ?? string.Empty
                            })
                    .Where(x =>
                        !string.IsNullOrWhiteSpace(
                            x.Text))
                    .ToList();

            if (populatedOptions.Count < 2)
            {
                errors.Add(
                    "A question must contain at least two answer options.");
            }

            // -------------------------------------------------
            // PREVENT GAPS IN OPTIONS
            //
            // Example:
            // A exists
            // B exists
            // C blank
            // D exists
            //
            // This is rejected.
            // -------------------------------------------------

            var foundBlank =
                false;

            for (
                var i = 0;
                i < optionTexts.Length;
                i++)
            {
                var hasValue =
                    !string.IsNullOrWhiteSpace(
                        optionTexts[i]);

                if (!hasValue)
                {
                    foundBlank =
                        true;
                }
                else if (foundBlank)
                {
                    errors.Add(
                        "Answer options must be entered consecutively without gaps.");

                    break;
                }
            }

            // -------------------------------------------------
            // CORRECT ANSWERS
            // -------------------------------------------------

            var correctAnswers =
                ParseCorrectAnswers(
                    row.CorrectAnswer);

            if (correctAnswers.Count == 0)
            {
                errors.Add(
                    "Correct answer is required.");
            }

            var validOptionLetters =
                populatedOptions
                    .Select(x =>
                        x.Letter)
                    .ToHashSet(
                        StringComparer.OrdinalIgnoreCase);

            foreach (
                var correctAnswer in
                correctAnswers)
            {
                if (!validOptionLetters.Contains(
                        correctAnswer))
                {
                    errors.Add(
                        $"Correct answer '{correctAnswer}' does not refer to an available option.");
                }
            }

            if (
                questionType ==
                    "SingleChoice" &&
                correctAnswers.Count !=
                    1)
            {
                errors.Add(
                    "A SingleChoice question must have exactly one correct answer.");
            }

            if (
                questionType ==
                    "MultipleResponse" &&
                correctAnswers.Count <
                    2)
            {
                errors.Add(
                    "A MultipleResponse question must have at least two correct answers.");
            }

            // -------------------------------------------------
            // DUPLICATE OPTION TEXT
            // -------------------------------------------------

            var duplicateOption =
                populatedOptions
                    .GroupBy(
                        x =>
                            x.Text.Trim(),
                        StringComparer.OrdinalIgnoreCase)
                    .Any(group =>
                        group.Count() > 1);

            if (duplicateOption)
            {
                errors.Add(
                    "Answer options cannot contain duplicate text.");
            }

            // -------------------------------------------------
            // REJECT INVALID ROW
            // -------------------------------------------------

            if (errors.Count > 0)
            {
                rejected.Add(
                    new QuestionImportFailure
                    {
                        RowNumber =
                            row.RowNumber,

                        SubjectCode =
                            subjectCode,

                        TopicCode =
                            topicCode,

                        QuestionText =
                            questionText,

                        Errors =
                            errors
                    });

                continue;
            }

            // -------------------------------------------------
            // CREATE QUESTION
            // -------------------------------------------------

            var question =
                new Question
                {
                    SubjectId =
                        subject!.Id,

                    SubjectTopicId =
                        topic!.Id,

                    QuestionText =
                        questionText,

                    QuestionType =
                        questionType,

                    DifficultyLevel =
                        difficultyLevel,

                    MaximumMark =
                        row.MaximumMark,

                    Explanation =
                        CleanOptional(
                            row.Explanation),

                    // IMPORTANT:
                    // Imported questions enter normal workflow.
                    Status =
                        "Draft",

                    IsActive =
                        true
                };

            for (
                var optionIndex = 0;
                optionIndex <
                    populatedOptions.Count;
                optionIndex++)
            {
                var option =
                    populatedOptions[
                        optionIndex];

                question.Options.Add(
                    new QuestionOption
                    {
                        OptionText =
                            option.Text,

                        IsCorrect =
                            correctAnswers.Contains(
                                option.Letter),

                        DisplayOrder =
                            optionIndex + 1
                    });
            }

            db.Questions.Add(
                question);

            imported.Add(
                new QuestionImportSuccess
                {
                    RowNumber =
                        row.RowNumber,

                    Question =
                        question,

                    SubjectCode =
                        subjectCode,

                    TopicCode =
                        topicCode
                });
        }

        // -----------------------------------------------------
        // SAVE VALID QUESTIONS
        // -----------------------------------------------------

        if (imported.Count > 0)
        {
            try
            {
                await db.SaveChangesAsync(
                    ct);
            }
            catch (DbUpdateException)
            {
                return Conflict(new
                {
                    message =
                        "The question import could not be completed because the database rejected one or more records."
                });
            }
        }

        // -----------------------------------------------------
        // RESPONSE
        // -----------------------------------------------------

        return Ok(new
        {
            fileName =
                file.FileName,

            totalRows =
                rows.Count,

            imported =
                imported.Count,

            rejected =
                rejected.Count,

            successfulQuestions =
                imported.Select(x => new
                {
                    x.RowNumber,

                    x.Question.Id,

                    x.SubjectCode,

                    x.TopicCode,

                    x.Question.QuestionText,

                    x.Question.QuestionType,

                    x.Question.DifficultyLevel,

                    x.Question.MaximumMark,

                    x.Question.Status
                }),

            rejectedRows =
                rejected.Select(x => new
                {
                    x.RowNumber,
                    x.SubjectCode,
                    x.TopicCode,
                    x.QuestionText,
                    x.Errors
                }),

            message =
                rejected.Count == 0
                    ? $"{imported.Count} question(s) imported successfully."
                    : $"{imported.Count} question(s) imported successfully and {rejected.Count} row(s) were rejected."
        });
    }

    // =========================================================
    // CHANGE QUESTION STATUS
    // =========================================================

    [HttpPatch("{id:guid}/status")]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator,QuestionManager,Moderator")]
    public async Task<IActionResult> ChangeStatus(
        Guid id,
        ChangeQuestionStatusRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(
                request.Status))
        {
            return BadRequest(
                "Question status is required.");
        }

        var question =
            await db.Questions
                .SingleOrDefaultAsync(
                    x => x.Id == id,
                    ct);

        if (question is null)
        {
            return NotFound(
                "Question was not found.");
        }

        var requestedStatus =
            request.Status.Trim();

        var normalisedStatus =
            requestedStatus
                .ToLowerInvariant()
                switch
                {
                    "submittedforreview" =>
                        "SubmittedForReview",

                    "returnedforcorrection" =>
                        "ReturnedForCorrection",

                    "approved" =>
                        "Approved",

                    "rejected" =>
                        "Rejected",

                    "retired" =>
                        "Retired",

                    _ =>
                        requestedStatus
                };

        var validTransition =
            question.Status switch
            {
                "Draft" =>
                    normalisedStatus ==
                        "SubmittedForReview",

                "ReturnedForCorrection" =>
                    normalisedStatus ==
                        "SubmittedForReview",

                "SubmittedForReview" =>
                    normalisedStatus ==
                        "Approved" ||
                    normalisedStatus ==
                        "ReturnedForCorrection" ||
                    normalisedStatus ==
                        "Rejected",

                "Approved" =>
                    normalisedStatus ==
                        "Retired",

                _ =>
                    false
            };

        if (!validTransition)
        {
            return Conflict(new
            {
                Message =
                    $"A question cannot move from '{question.Status}' to '{normalisedStatus}'.",

                CurrentStatus =
                    question.Status
            });
        }

        var isReviewDecision =
            normalisedStatus ==
                "Approved" ||
            normalisedStatus ==
                "ReturnedForCorrection" ||
            normalisedStatus ==
                "Rejected";

        if (
            isReviewDecision &&
            !User.IsInRole(
                "SuperAdministrator") &&
            !User.IsInRole(
                "Moderator"))
        {
            return Forbid();
        }

        question.Status =
            normalisedStatus;

        question.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        return Ok(new
        {
            question.Id,
            question.QuestionText,
            question.Status,
            question.UpdatedAtUtc
        });
    }

    // =========================================================
    // VALIDATE QUESTION REQUEST
    // =========================================================

    private async Task<IActionResult?>
        ValidateQuestionRequest(
            Guid subjectId,
            Guid subjectTopicId,
            string questionText,
            string questionType,
            decimal maximumMark,
            List<CreateQuestionOptionRequest>? options,
            CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(
                questionText))
        {
            return BadRequest(
                "Question text is required.");
        }

        if (string.IsNullOrWhiteSpace(
                questionType))
        {
            return BadRequest(
                "Question type is required.");
        }

        var normalizedType =
            NormalizeQuestionType(
                questionType);

        if (
            normalizedType !=
                "SingleChoice" &&
            normalizedType !=
                "MultipleResponse")
        {
            return BadRequest(
                "Question type must be SingleChoice or MultipleResponse.");
        }

        if (maximumMark <= 0)
        {
            return BadRequest(
                "Maximum mark must be greater than zero.");
        }

        if (
            options is null ||
            options.Count < 2)
        {
            return BadRequest(
                "A question must have at least two options.");
        }

        if (
            options.Any(
                x =>
                    string.IsNullOrWhiteSpace(
                        x.OptionText)))
        {
            return BadRequest(
                "Every answer option must contain text.");
        }

        var duplicateDisplayOrders =
            options
                .GroupBy(
                    x =>
                        x.DisplayOrder)
                .Any(group =>
                    group.Count() >
                        1);

        if (duplicateDisplayOrders)
        {
            return BadRequest(
                "Every answer option must have a unique display order.");
        }

        var duplicateOptionText =
            options
                .GroupBy(
                    x =>
                        x.OptionText.Trim(),
                    StringComparer.OrdinalIgnoreCase)
                .Any(group =>
                    group.Count() >
                        1);

        if (duplicateOptionText)
        {
            return BadRequest(
                "Answer options cannot contain duplicate text.");
        }

        var subjectExists =
            await db.Subjects
                .AnyAsync(
                    x =>
                        x.Id ==
                            subjectId &&
                        x.IsActive,
                    ct);

        if (!subjectExists)
        {
            return BadRequest(
                "The selected subject was not found or is inactive.");
        }

        var topicMatchesSubject =
            await db.SubjectTopics
                .AnyAsync(
                    x =>
                        x.Id ==
                            subjectTopicId &&
                        x.SubjectId ==
                            subjectId &&
                        x.IsActive,
                    ct);

        if (!topicMatchesSubject)
        {
            return BadRequest(
                "The selected topic was not found or does not belong to the selected subject.");
        }

        var correctAnswerCount =
            options.Count(
                x =>
                    x.IsCorrect);

        if (
            normalizedType ==
                "SingleChoice" &&
            correctAnswerCount !=
                1)
        {
            return BadRequest(
                "A single-choice question must have exactly one correct option.");
        }

        if (
            normalizedType ==
                "MultipleResponse" &&
            correctAnswerCount <
                2)
        {
            return BadRequest(
                "A multiple-response question must have at least two correct options.");
        }

        return null;
    }

    // =========================================================
    // EXCEL IMPORT READER
    // =========================================================

    private static List<QuestionImportRow>
        ReadExcelRows(
            Stream stream)
    {
        using var workbook =
            new XLWorkbook(
                stream);

        var worksheet =
            workbook.Worksheets
                .FirstOrDefault();

        if (worksheet is null)
        {
            throw new InvalidOperationException(
                "The Excel workbook does not contain a worksheet.");
        }

        var firstRow =
            worksheet.FirstRowUsed();

        if (firstRow is null)
        {
            return [];
        }

        var headers =
            BuildExcelHeaderMap(
                firstRow);

        ValidateImportHeaders(
            headers.Keys);

        var result =
            new List<QuestionImportRow>();

        var lastRow =
            worksheet.LastRowUsed()
                ?.RowNumber()
            ?? firstRow.RowNumber();

        for (
            var rowNumber =
                firstRow.RowNumber() +
                1;
            rowNumber <=
                lastRow;
            rowNumber++)
        {
            var row =
                worksheet.Row(
                    rowNumber);

            if (row.IsEmpty())
            {
                continue;
            }

            string Get(
                string header)
            {
                return headers
                    .TryGetValue(
                        header,
                        out var column)
                    ? row.Cell(
                            column)
                        .GetFormattedString()
                        .Trim()
                    : string.Empty;
            }

            var importRow =
                new QuestionImportRow
                {
                    RowNumber =
                        rowNumber,

                    SubjectCode =
                        Get(
                            "subjectcode"),

                    TopicCode =
                        Get(
                            "topiccode"),

                    QuestionText =
                        Get(
                            "questiontext"),

                    QuestionType =
                        Get(
                            "questiontype"),

                    DifficultyLevel =
                        Get(
                            "difficultylevel"),

                    OptionA =
                        Get(
                            "optiona"),

                    OptionB =
                        Get(
                            "optionb"),

                    OptionC =
                        Get(
                            "optionc"),

                    OptionD =
                        Get(
                            "optiond"),

                    OptionE =
                        Get(
                            "optione"),

                    OptionF =
                        Get(
                            "optionf"),

                    OptionG =
                        Get(
                            "optiong"),

                    OptionH =
                        Get(
                            "optionh"),

                    CorrectAnswer =
                        Get(
                            "correctanswer"),

                    Explanation =
                        Get(
                            "explanation")
                };

            var maximumMarkValue =
                Get(
                    "maximummark");

            if (decimal.TryParse(
                    maximumMarkValue,
                    NumberStyles.Number,
                    CultureInfo.InvariantCulture,
                    out var maximumMark))
            {
                importRow.MaximumMark =
                    maximumMark;
            }
            else if (decimal.TryParse(
                    maximumMarkValue,
                    out maximumMark))
            {
                importRow.MaximumMark =
                    maximumMark;
            }

            result.Add(
                importRow);
        }

        return result;
    }

    // =========================================================
    // CSV IMPORT READER
    // =========================================================

    private static List<QuestionImportRow>
        ReadCsvRows(
            Stream stream)
    {
        using var reader =
            new StreamReader(
                stream,
                Encoding.UTF8,
                detectEncodingFromByteOrderMarks:
                    true);

        var allText =
            reader.ReadToEnd();

        var records =
            ParseCsv(
                allText);

        if (records.Count == 0)
        {
            return [];
        }

        var headers =
            records[0]
                .Select(
                    NormalizeHeader)
                .ToArray();

        ValidateImportHeaders(
            headers);

        var result =
            new List<QuestionImportRow>();

        for (
            var rowIndex =
                1;
            rowIndex <
                records.Count;
            rowIndex++)
        {
            var values =
                records[rowIndex];

            if (
                values.All(
                    string.IsNullOrWhiteSpace))
            {
                continue;
            }

            string Get(
                string header)
            {
                var column =
                    Array.FindIndex(
                        headers,
                        x =>
                            x ==
                            header);

                if (
                    column < 0 ||
                    column >=
                        values.Count)
                {
                    return string.Empty;
                }

                return values[
                        column]
                    .Trim();
            }

            var importRow =
                new QuestionImportRow
                {
                    RowNumber =
                        rowIndex + 1,

                    SubjectCode =
                        Get(
                            "subjectcode"),

                    TopicCode =
                        Get(
                            "topiccode"),

                    QuestionText =
                        Get(
                            "questiontext"),

                    QuestionType =
                        Get(
                            "questiontype"),

                    DifficultyLevel =
                        Get(
                            "difficultylevel"),

                    OptionA =
                        Get(
                            "optiona"),

                    OptionB =
                        Get(
                            "optionb"),

                    OptionC =
                        Get(
                            "optionc"),

                    OptionD =
                        Get(
                            "optiond"),

                    OptionE =
                        Get(
                            "optione"),

                    OptionF =
                        Get(
                            "optionf"),

                    OptionG =
                        Get(
                            "optiong"),

                    OptionH =
                        Get(
                            "optionh"),

                    CorrectAnswer =
                        Get(
                            "correctanswer"),

                    Explanation =
                        Get(
                            "explanation")
                };

            var maximumMarkValue =
                Get(
                    "maximummark");

            if (decimal.TryParse(
                    maximumMarkValue,
                    NumberStyles.Number,
                    CultureInfo.InvariantCulture,
                    out var maximumMark))
            {
                importRow.MaximumMark =
                    maximumMark;
            }
            else if (decimal.TryParse(
                    maximumMarkValue,
                    out maximumMark))
            {
                importRow.MaximumMark =
                    maximumMark;
            }

            result.Add(
                importRow);
        }

        return result;
    }

    // =========================================================
    // CSV PARSER
    // =========================================================

    private static List<List<string>>
        ParseCsv(
            string text)
    {
        var rows =
            new List<List<string>>();

        var row =
            new List<string>();

        var value =
            new StringBuilder();

        var insideQuotes =
            false;

        for (
            var i = 0;
            i < text.Length;
            i++)
        {
            var character =
                text[i];

            if (insideQuotes)
            {
                if (character == '"')
                {
                    if (
                        i + 1 <
                            text.Length &&
                        text[i + 1] ==
                            '"')
                    {
                        value.Append(
                            '"');

                        i++;
                    }
                    else
                    {
                        insideQuotes =
                            false;
                    }
                }
                else
                {
                    value.Append(
                        character);
                }

                continue;
            }

            if (character == '"')
            {
                insideQuotes =
                    true;
            }
            else if (
                character == ',')
            {
                row.Add(
                    value.ToString());

                value.Clear();
            }
            else if (
                character == '\r')
            {
                // Ignore CR.
            }
            else if (
                character == '\n')
            {
                row.Add(
                    value.ToString());

                value.Clear();

                rows.Add(
                    row);

                row =
                    new List<string>();
            }
            else
            {
                value.Append(
                    character);
            }
        }

        if (
            value.Length > 0 ||
            row.Count > 0)
        {
            row.Add(
                value.ToString());

            rows.Add(
                row);
        }

        return rows;
    }

    // =========================================================
    // EXCEL HEADER MAP
    // =========================================================

    private static Dictionary<string, int>
        BuildExcelHeaderMap(
            IXLRow row)
    {
        var result =
            new Dictionary<string, int>(
                StringComparer.OrdinalIgnoreCase);

        foreach (
            var cell in
            row.CellsUsed())
        {
            var header =
                NormalizeHeader(
                    cell.GetString());

            if (!string.IsNullOrWhiteSpace(
                    header))
            {
                result[header] =
                    cell.Address
                        .ColumnNumber;
            }
        }

        return result;
    }

    // =========================================================
    // IMPORT HEADER VALIDATION
    // =========================================================

    private static void
        ValidateImportHeaders(
            IEnumerable<string> headers)
    {
        var available =
            new HashSet<string>(
                headers.Select(
                    NormalizeHeader),
                StringComparer.OrdinalIgnoreCase);

        var required =
            new[]
            {
                "subjectcode",
                "topiccode",
                "questiontext",
                "questiontype",
                "difficultylevel",
                "maximummark",
                "optiona",
                "optionb",
                "correctanswer"
            };

        var missing =
            required
                .Where(
                    x =>
                        !available.Contains(
                            x))
                .ToArray();

        if (missing.Length > 0)
        {
            var friendlyNames =
                missing
                    .Select(
                        GetFriendlyImportHeader)
                    .ToArray();

            throw new InvalidOperationException(
                "The question import file is missing required column(s): " +
                string.Join(
                    ", ",
                    friendlyNames) +
                ".");
        }
    }

    // =========================================================
    // FRIENDLY HEADER NAME
    // =========================================================

    private static string
        GetFriendlyImportHeader(
            string header)
    {
        return header switch
        {
            "subjectcode" =>
                "Subject Code",

            "topiccode" =>
                "Topic Code",

            "questiontext" =>
                "Question Text",

            "questiontype" =>
                "Question Type",

            "difficultylevel" =>
                "Difficulty Level",

            "maximummark" =>
                "Maximum Mark",

            "optiona" =>
                "Option A",

            "optionb" =>
                "Option B",

            "correctanswer" =>
                "Correct Answer",

            _ =>
                header
        };
    }

    // =========================================================
    // PARSE CORRECT ANSWERS
    //
    // Supports:
    //
    // A
    // A,B
    // A, B, D
    // A;B;D
    // A B D
    // =========================================================

    private static HashSet<string>
        ParseCorrectAnswers(
            string? value)
    {
        if (string.IsNullOrWhiteSpace(
                value))
        {
            return new HashSet<string>(
                StringComparer.OrdinalIgnoreCase);
        }

        var normalized =
            value
                .Trim()
                .ToUpperInvariant()
                .Replace(
                    ";",
                    ",")
                .Replace(
                    "|",
                    ",")
                .Replace(
                    "/",
                    ",");

        var pieces =
            normalized
                .Split(
                    new[]
                    {
                        ',',
                        ' ',
                        '\t'
                    },
                    StringSplitOptions
                        .RemoveEmptyEntries |
                    StringSplitOptions
                        .TrimEntries);

        return pieces
            .Where(
                x =>
                    x.Length ==
                        1 &&
                    x[0] >=
                        'A' &&
                    x[0] <=
                        'H')
            .ToHashSet(
                StringComparer.OrdinalIgnoreCase);
    }

    // =========================================================
    // NORMALIZE IMPORT HEADER
    //
    // These all become the same:
    //
    // Subject Code
    // SubjectCode
    // subject_code
    // =========================================================

    private static string
        NormalizeHeader(
            string value)
    {
        if (string.IsNullOrWhiteSpace(
                value))
        {
            return string.Empty;
        }

        return new string(
            value
                .Trim()
                .ToLowerInvariant()
                .Where(
                    char.IsLetterOrDigit)
                .ToArray());
    }

    // =========================================================
    // NORMALIZE QUESTION TYPE
    // =========================================================

    private static string
        NormalizeQuestionType(
            string? value)
    {
        if (string.IsNullOrWhiteSpace(
                value))
        {
            return string.Empty;
        }

        var normalized =
            NormalizeHeader(
                value);

        return normalized switch
        {
            "singlechoice" =>
                "SingleChoice",

            "single" =>
                "SingleChoice",

            "multiplechoice" =>
                "SingleChoice",

            "mcq" =>
                "SingleChoice",

            "multipleresponse" =>
                "MultipleResponse",

            "multipleanswer" =>
                "MultipleResponse",

            "multipleanswers" =>
                "MultipleResponse",

            "multiselect" =>
                "MultipleResponse",

            _ =>
                value.Trim()
        };
    }

    // =========================================================
    // NORMALIZE DIFFICULTY
    // =========================================================

    private static string
        NormalizeDifficulty(
            string? value)
    {
        if (string.IsNullOrWhiteSpace(
                value))
        {
            return string.Empty;
        }

        return value
            .Trim()
            .ToLowerInvariant()
            switch
            {
                "easy" =>
                    "Easy",

                "moderate" =>
                    "Moderate",

                "medium" =>
                    "Moderate",

                "difficult" =>
                    "Difficult",

                "hard" =>
                    "Difficult",

                _ =>
                    value.Trim()
            };
    }

    // =========================================================
    // OPTIONAL STRING CLEANER
    // =========================================================

    private static string?
        CleanOptional(
            string? value)
    {
        return string.IsNullOrWhiteSpace(
                value)
            ? null
            : value.Trim();
    }

    // =========================================================
    // RESPONSE BUILDER
    // =========================================================

    private static object
        CreateQuestionResponse(
            Question question)
    {
        return new
        {
            question.Id,
            question.SubjectId,
            question.SubjectTopicId,
            question.QuestionText,
            question.QuestionType,
            question.DifficultyLevel,
            question.MaximumMark,
            question.Status,
            question.Explanation,
            question.IsActive,
            question.CreatedAtUtc,
            question.UpdatedAtUtc,

            Options =
                question.Options
                    .OrderBy(
                        x =>
                            x.DisplayOrder)
                    .Select(x => new
                    {
                        x.Id,
                        x.OptionText,
                        x.IsCorrect,
                        x.DisplayOrder
                    })
                    .ToList()
        };
    }
}

// =============================================================
// REQUEST MODELS
// =============================================================

public sealed class CreateQuestionRequest
{
    public Guid SubjectId { get; set; }

    public Guid SubjectTopicId { get; set; }

    public string QuestionText { get; set; }
        = string.Empty;

    public string QuestionType { get; set; }
        = "SingleChoice";

    public string DifficultyLevel { get; set; }
        = "Moderate";

    public decimal MaximumMark { get; set; }
        = 1;

    public string? Explanation { get; set; }

    public List<CreateQuestionOptionRequest>
        Options { get; set; }
        = new();
}

public sealed class UpdateQuestionRequest
{
    public Guid SubjectId { get; set; }

    public Guid SubjectTopicId { get; set; }

    public string QuestionText { get; set; }
        = string.Empty;

    public string QuestionType { get; set; }
        = "SingleChoice";

    public string DifficultyLevel { get; set; }
        = "Moderate";

    public decimal MaximumMark { get; set; }
        = 1;

    public string? Explanation { get; set; }

    public bool IsActive { get; set; }
        = true;

    public List<CreateQuestionOptionRequest>
        Options { get; set; }
        = new();
}

public sealed class CreateQuestionOptionRequest
{
    public string OptionText { get; set; }
        = string.Empty;

    public bool IsCorrect { get; set; }

    public int DisplayOrder { get; set; }
}

public sealed class ChangeQuestionStatusRequest
{
    public string Status { get; set; }
        = string.Empty;
}

// =============================================================
// QUESTION IMPORT MODELS
// =============================================================

public sealed class QuestionImportRow
{
    public int RowNumber { get; set; }

    public string SubjectCode { get; set; }
        = string.Empty;

    public string TopicCode { get; set; }
        = string.Empty;

    public string QuestionText { get; set; }
        = string.Empty;

    public string QuestionType { get; set; }
        = string.Empty;

    public string DifficultyLevel { get; set; }
        = string.Empty;

    public decimal MaximumMark { get; set; }

    public string OptionA { get; set; }
        = string.Empty;

    public string OptionB { get; set; }
        = string.Empty;

    public string OptionC { get; set; }
        = string.Empty;

    public string OptionD { get; set; }
        = string.Empty;

    public string OptionE { get; set; }
        = string.Empty;

    public string OptionF { get; set; }
        = string.Empty;

    public string OptionG { get; set; }
        = string.Empty;

    public string OptionH { get; set; }
        = string.Empty;

    public string CorrectAnswer { get; set; }
        = string.Empty;

    public string Explanation { get; set; }
        = string.Empty;
}

public sealed class QuestionImportFailure
{
    public int RowNumber { get; set; }

    public string SubjectCode { get; set; }
        = string.Empty;

    public string TopicCode { get; set; }
        = string.Empty;

    public string QuestionText { get; set; }
        = string.Empty;

    public List<string> Errors { get; set; }
        = new();
}

public sealed class QuestionImportSuccess
{
    public int RowNumber { get; set; }

    public Question Question { get; set; }
        = null!;

    public string SubjectCode { get; set; }
        = string.Empty;

    public string TopicCode { get; set; }
        = string.Empty;
}
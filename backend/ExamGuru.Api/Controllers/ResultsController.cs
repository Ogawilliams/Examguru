using System.Security.Claims;
using ClosedXML.Excel;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/results")]
[Authorize]
public sealed class ResultsController(
    ExamGuruDbContext db) : ControllerBase
{
    // =========================================================
    // ADMIN / STAFF - GET ALL RESULTS
    // GET /api/results
    // =========================================================

    [HttpGet]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Invigilator")]
    public async Task<IActionResult> GetAll(
        [FromQuery] Guid? examinationId,
        [FromQuery] Guid? candidateId,
        CancellationToken ct)
    {
        var query = db.ExaminationSessions
            .AsNoTracking()
            .Where(x =>
                x.Status == "Submitted");

        if (examinationId.HasValue)
        {
            query = query.Where(
                x =>
                    x.ExaminationCandidate
                        .ExaminationId ==
                    examinationId.Value);
        }

        if (candidateId.HasValue)
        {
            query = query.Where(
                x =>
                    x.ExaminationCandidate
                        .CandidateId ==
                    candidateId.Value);
        }

        var results = await query
            .OrderByDescending(
                x => x.SubmittedAtUtc)
            .Select(x => new
            {
                SessionId =
                    x.Id,

                x.ExaminationCandidate
                    .ExaminationId,

                ExaminationName =
                    x.ExaminationCandidate
                        .Examination.Name,

                ExaminationCode =
                    x.ExaminationCandidate
                        .Examination.Code,

                x.ExaminationCandidate
                    .CandidateId,

                ExaminationNumber =
                    x.ExaminationCandidate
                        .Candidate
                        .ExaminationNumber,

                CandidateName =
                    x.ExaminationCandidate
                        .Candidate.FirstName +
                    " " +
                    x.ExaminationCandidate
                        .Candidate.LastName,

                x.Score,

                x.MaximumScore,

                x.PercentageScore,

                PassMarkPercentage =
                    x.ExaminationCandidate
                        .Examination
                        .PassMarkPercentage,

                x.HasPassed,

                x.IsResultPublished,

                x.ResultPublishedAtUtc,

                x.StartedAtUtc,

                x.SubmittedAtUtc
            })
            .ToListAsync(ct);

        return Ok(results);
    }

    // =========================================================
    // CANDIDATE - GET MY PUBLISHED RESULTS
    // GET /api/results/my
    // =========================================================

    [HttpGet("my")]
    [Authorize(Roles = "Candidate")]
    public async Task<IActionResult> GetMyResults(
        CancellationToken ct)
    {
        var candidateIdClaim =
            User.FindFirstValue(
                "candidateId");

        if (
            string.IsNullOrWhiteSpace(
                candidateIdClaim) ||
            !Guid.TryParse(
                candidateIdClaim,
                out var candidateId))
        {
            return Unauthorized(new
            {
                message =
                    "Candidate identity could not be determined."
            });
        }

        var results =
            await db.ExaminationSessions
                .AsNoTracking()
                .Where(x =>
                    x.ExaminationCandidate
                        .CandidateId ==
                    candidateId &&
                    x.Status ==
                    "Submitted" &&
                    x.IsResultPublished)
                .OrderByDescending(
                    x =>
                        x.ResultPublishedAtUtc)
                .Select(x => new
                {
                    SessionId =
                        x.Id,

                    x.ExaminationCandidate
                        .ExaminationId,

                    ExaminationName =
                        x.ExaminationCandidate
                            .Examination.Name,

                    ExaminationCode =
                        x.ExaminationCandidate
                            .Examination.Code,

                    ExaminationNumber =
                        x.ExaminationCandidate
                            .Candidate
                            .ExaminationNumber,

                    CandidateName =
                        x.ExaminationCandidate
                            .Candidate.FirstName +
                        " " +
                        x.ExaminationCandidate
                            .Candidate.LastName,

                    x.Score,

                    x.MaximumScore,

                    x.PercentageScore,

                    PassMarkPercentage =
                        x.ExaminationCandidate
                            .Examination
                            .PassMarkPercentage,

                    x.HasPassed,

                    x.ResultPublishedAtUtc,

                    x.SubmittedAtUtc
                })
                .ToListAsync(ct);

        return Ok(results);
    }

    // =========================================================
    // ADMIN / STAFF - GET ONE RESULT
    // GET /api/results/{sessionId}
    // =========================================================

    [HttpGet("{sessionId:guid}")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Invigilator")]
    public async Task<IActionResult> GetBySession(
        Guid sessionId,
        CancellationToken ct)
    {
        var result =
            await db.ExaminationSessions
                .AsNoTracking()
                .Where(x =>
                    x.Id ==
                    sessionId &&
                    x.Status ==
                    "Submitted")
                .Select(x => new
                {
                    SessionId =
                        x.Id,

                    x.ExaminationCandidate
                        .ExaminationId,

                    ExaminationName =
                        x.ExaminationCandidate
                            .Examination.Name,

                    ExaminationCode =
                        x.ExaminationCandidate
                            .Examination.Code,

                    x.ExaminationCandidate
                        .CandidateId,

                    ExaminationNumber =
                        x.ExaminationCandidate
                            .Candidate
                            .ExaminationNumber,

                    CandidateName =
                        x.ExaminationCandidate
                            .Candidate.FirstName +
                        " " +
                        x.ExaminationCandidate
                            .Candidate.LastName,

                    x.Score,

                    x.MaximumScore,

                    x.PercentageScore,

                    PassMarkPercentage =
                        x.ExaminationCandidate
                            .Examination
                            .PassMarkPercentage,

                    x.HasPassed,

                    AnsweredQuestions =
                        x.Answers.Count,

                    TotalQuestions =
                        x.SessionQuestions.Count,

                    x.IsResultPublished,

                    x.ResultPublishedAtUtc,

                    x.StartedAtUtc,

                    x.ExpiresAtUtc,

                    x.SubmittedAtUtc
                })
                .SingleOrDefaultAsync(ct);

        if (result is null)
        {
            return NotFound(
                "Submitted examination result was not found.");
        }

        return Ok(result);
    }

    // =========================================================
    // ADMIN / STAFF - RESULT DETAILS
    // GET /api/results/{sessionId}/details
    // =========================================================

    [HttpGet("{sessionId:guid}/details")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Invigilator")]
    public async Task<IActionResult> GetDetails(
        Guid sessionId,
        CancellationToken ct)
    {
        var session =
            await db.ExaminationSessions
                .AsNoTracking()
                .Where(x =>
                    x.Id ==
                    sessionId &&
                    x.Status ==
                    "Submitted")
                .Select(x => new
                {
                    SessionId =
                        x.Id,

                    ExaminationName =
                        x.ExaminationCandidate
                            .Examination.Name,

                    ExaminationCode =
                        x.ExaminationCandidate
                            .Examination.Code,

                    ExaminationNumber =
                        x.ExaminationCandidate
                            .Candidate
                            .ExaminationNumber,

                    CandidateName =
                        x.ExaminationCandidate
                            .Candidate.FirstName +
                        " " +
                        x.ExaminationCandidate
                            .Candidate.LastName,

                    x.Score,

                    x.MaximumScore,

                    x.PercentageScore,

                    PassMarkPercentage =
                        x.ExaminationCandidate
                            .Examination
                            .PassMarkPercentage,

                    x.HasPassed,

                    x.IsResultPublished,

                    x.ResultPublishedAtUtc,

                    Questions =
                        x.SessionQuestions
                            .OrderBy(
                                q =>
                                    q.DisplayOrder)
                            .Select(q => new
                            {
                                q.DisplayOrder,

                                QuestionId =
                                    q.Question.Id,

                                q.Question
                                    .QuestionText,

                                q.Question
                                    .MaximumMark,

                                CandidateAnswer =
                                    x.Answers
                                        .Where(a =>
                                            a.QuestionId ==
                                            q.QuestionId)
                                        .Select(a => new
                                        {
                                            a.SelectedOptionId,

                                            SelectedOptionText =
                                                a.SelectedOption !=
                                                null
                                                    ? a.SelectedOption
                                                        .OptionText
                                                    : null,

                                            a.IsCorrect,

                                            a.AwardedMark
                                        })
                                        .FirstOrDefault(),

                                CorrectOptions =
                                    q.Question
                                        .Options
                                        .Where(o =>
                                            o.IsCorrect)
                                        .OrderBy(o =>
                                            o.DisplayOrder)
                                        .Select(o => new
                                        {
                                            o.Id,

                                            o.OptionText
                                        })
                                        .ToList()
                            })
                            .ToList(),

                    x.StartedAtUtc,

                    x.SubmittedAtUtc
                })
                .SingleOrDefaultAsync(ct);

        if (session is null)
        {
            return NotFound(
                "Submitted examination result was not found.");
        }

        return Ok(session);
    }

    // =========================================================
    // ADMIN - EXPORT RESULTS TO EXCEL
    //
    // GET /api/results/export/excel
    // GET /api/results/export/excel?examinationId={id}
    // =========================================================

    [HttpGet("export/excel")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> ExportExcel(
        [FromQuery] Guid? examinationId,
        CancellationToken ct)
    {
        var query =
            db.ExaminationSessions
                .AsNoTracking()
                .Where(x =>
                    x.Status ==
                    "Submitted");

        if (examinationId.HasValue)
        {
            query =
                query.Where(x =>
                    x.ExaminationCandidate
                        .ExaminationId ==
                    examinationId.Value);
        }

        var results =
            await query
                .OrderBy(x =>
                    x.ExaminationCandidate
                        .Examination.Name)
                .ThenBy(x =>
                    x.ExaminationCandidate
                        .Candidate
                        .ExaminationNumber)
                .Select(x => new
                {
                    ExaminationId =
                        x.ExaminationCandidate
                            .ExaminationId,

                    ExaminationName =
                        x.ExaminationCandidate
                            .Examination.Name,

                    ExaminationCode =
                        x.ExaminationCandidate
                            .Examination.Code,

                    ExaminationNumber =
                        x.ExaminationCandidate
                            .Candidate
                            .ExaminationNumber,

                    RegistrationNumber =
                        x.ExaminationCandidate
                            .Candidate
                            .RegistrationNumber,

                    CandidateName =
                        x.ExaminationCandidate
                            .Candidate.FirstName +
                        " " +
                        x.ExaminationCandidate
                            .Candidate.LastName,

                    x.Score,

                    x.MaximumScore,

                    x.PercentageScore,

                    PassMarkPercentage =
                        x.ExaminationCandidate
                            .Examination
                            .PassMarkPercentage,

                    x.HasPassed,

                    x.IsResultPublished,

                    x.ResultPublishedAtUtc,

                    x.StartedAtUtc,

                    x.SubmittedAtUtc
                })
                .ToListAsync(ct);

        if (results.Count == 0)
        {
            return NotFound(new
            {
                message =
                    "No submitted examination results were found for export."
            });
        }

        using var workbook =
            new XLWorkbook();

        var worksheet =
            workbook.Worksheets.Add(
                "Results");

        // -----------------------------------------------------
        // TITLE
        // -----------------------------------------------------

        worksheet.Cell(
                1,
                1)
            .Value =
            "ExamGuru Examination Results";

        worksheet.Range(
                1,
                1,
                1,
                13)
            .Merge();

        worksheet.Cell(
                1,
                1)
            .Style.Font.Bold =
            true;

        worksheet.Cell(
                1,
                1)
            .Style.Font.FontSize =
            16;

        // -----------------------------------------------------
        // GENERATED DATE
        // -----------------------------------------------------

        worksheet.Cell(
                2,
                1)
            .Value =
            "Generated UTC";

        worksheet.Cell(
                2,
                2)
            .Value =
            DateTime.UtcNow;

        worksheet.Cell(
                2,
                2)
            .Style.DateFormat.Format =
            "yyyy-MM-dd HH:mm:ss";

        // -----------------------------------------------------
        // COLUMN HEADERS
        // -----------------------------------------------------

        var headerRow =
            4;

        var headers =
            new[]
            {
                "S/N",
                "Examination Number",
                "Registration Number",
                "Candidate Name",
                "Examination",
                "Examination Code",
                "Score",
                "Maximum Score",
                "Percentage",
                "Pass Mark",
                "Outcome",
                "Publication",
                "Submitted"
            };

        for (
            var column = 0;
            column <
            headers.Length;
            column++)
        {
            worksheet.Cell(
                    headerRow,
                    column + 1)
                .Value =
                headers[column];
        }

        var headerRange =
            worksheet.Range(
                headerRow,
                1,
                headerRow,
                headers.Length);

        headerRange
            .Style
            .Font
            .Bold =
            true;

        headerRange
            .Style
            .Alignment
            .Horizontal =
            XLAlignmentHorizontalValues
                .Center;

        // -----------------------------------------------------
        // DATA
        // -----------------------------------------------------

        var rowNumber =
            headerRow + 1;

        var serialNumber =
            1;

        foreach (
            var result in
            results)
        {
            worksheet.Cell(
                    rowNumber,
                    1)
                .Value =
                serialNumber;

            worksheet.Cell(
                    rowNumber,
                    2)
                .Value =
                result.ExaminationNumber;

            worksheet.Cell(
                    rowNumber,
                    3)
                .Value =
                result.RegistrationNumber
                ?? string.Empty;

            worksheet.Cell(
                    rowNumber,
                    4)
                .Value =
                result.CandidateName;

            worksheet.Cell(
                    rowNumber,
                    5)
                .Value =
                result.ExaminationName;

            worksheet.Cell(
                    rowNumber,
                    6)
                .Value =
                result.ExaminationCode;

            worksheet.Cell(
                    rowNumber,
                    7)
                .Value =
                result.Score;

            worksheet.Cell(
                    rowNumber,
                    8)
                .Value =
                result.MaximumScore;

            worksheet.Cell(
                    rowNumber,
                    9)
                .Value =
                result.PercentageScore;

            worksheet.Cell(
                    rowNumber,
                    10)
                .Value =
                result.PassMarkPercentage;

            worksheet.Cell(
                    rowNumber,
                    11)
                .Value =
                result.HasPassed
                    ? "Passed"
                    : "Failed";

            worksheet.Cell(
                    rowNumber,
                    12)
                .Value =
                result.IsResultPublished
                    ? "Published"
                    : "Unpublished";

            if (
                result.SubmittedAtUtc
                    .HasValue)
            {
                worksheet.Cell(
                        rowNumber,
                        13)
                    .Value =
                    result.SubmittedAtUtc
                        .Value;

                worksheet.Cell(
                        rowNumber,
                        13)
                    .Style
                    .DateFormat
                    .Format =
                    "yyyy-MM-dd HH:mm:ss";
            }

            rowNumber++;
            serialNumber++;
        }

        // -----------------------------------------------------
        // FORMATTING
        // -----------------------------------------------------

        worksheet.Column(9)
            .Style
            .NumberFormat
            .Format =
            "0.00";

        worksheet.Column(10)
            .Style
            .NumberFormat
            .Format =
            "0.00";

        worksheet.Columns()
            .AdjustToContents();

        worksheet.SheetView
            .FreezeRows(
                headerRow);

        // -----------------------------------------------------
        // SAVE
        // -----------------------------------------------------

        using var stream =
            new MemoryStream();

        workbook.SaveAs(
            stream);

        var bytes =
            stream.ToArray();

        var fileName =
            examinationId.HasValue
                ? $"ExamGuru-Results-{examinationId.Value:N}.xlsx"
                : $"ExamGuru-All-Results-{DateTime.UtcNow:yyyyMMdd-HHmmss}.xlsx";

        return File(
            bytes,
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            fileName);
    }

    // =========================================================
    // ADMIN - EXPORT RESULTS REGISTER TO PDF
    //
    // GET /api/results/export/pdf
    // GET /api/results/export/pdf?examinationId={id}
    // =========================================================

    [HttpGet("export/pdf")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> ExportPdf(
        [FromQuery] Guid? examinationId,
        CancellationToken ct)
    {
        var query =
            db.ExaminationSessions
                .AsNoTracking()
                .Where(x =>
                    x.Status ==
                    "Submitted");

        if (examinationId.HasValue)
        {
            query =
                query.Where(x =>
                    x.ExaminationCandidate
                        .ExaminationId ==
                    examinationId.Value);
        }

        var results =
            await query
                .OrderBy(x =>
                    x.ExaminationCandidate
                        .Examination.Name)
                .ThenBy(x =>
                    x.ExaminationCandidate
                        .Candidate
                        .ExaminationNumber)
                .Select(x => new
                {
                    ExaminationName =
                        x.ExaminationCandidate
                            .Examination.Name,

                    ExaminationCode =
                        x.ExaminationCandidate
                            .Examination.Code,

                    ExaminationNumber =
                        x.ExaminationCandidate
                            .Candidate
                            .ExaminationNumber,

                    CandidateName =
                        x.ExaminationCandidate
                            .Candidate.FirstName +
                        " " +
                        x.ExaminationCandidate
                            .Candidate.LastName,

                    x.Score,

                    x.MaximumScore,

                    x.PercentageScore,

                    PassMarkPercentage =
                        x.ExaminationCandidate
                            .Examination
                            .PassMarkPercentage,

                    x.HasPassed,

                    x.IsResultPublished,

                    x.SubmittedAtUtc
                })
                .ToListAsync(ct);

        if (
            results.Count ==
            0)
        {
            return NotFound(new
            {
                message =
                    "No submitted examination results were found for export."
            });
        }

        var document =
            Document.Create(
                container =>
                {
                    container.Page(
                        page =>
                        {
                            page.Size(
                                PageSizes
                                    .A4
                                    .Landscape());

                            page.Margin(
                                24);

                            page.DefaultTextStyle(
                                style =>
                                    style.FontSize(
                                        8));

                            page.Header()
                                .Column(
                                    column =>
                                    {
                                        column.Item()
                                            .Text(
                                                "ExamGuru Examination Results")
                                            .FontSize(
                                                18)
                                            .Bold();

                                        column.Item()
                                            .Text(
                                                $"Generated: {DateTime.UtcNow:dd MMM yyyy HH:mm} UTC");
                                    });

                            page.Content()
                                .PaddingVertical(
                                    12)
                                .Table(
                                    table =>
                                    {
                                        table.ColumnsDefinition(
                                            columns =>
                                            {
                                                columns
                                                    .ConstantColumn(
                                                        28);

                                                columns
                                                    .RelativeColumn(
                                                        1.2f);

                                                columns
                                                    .RelativeColumn(
                                                        1.8f);

                                                columns
                                                    .RelativeColumn(
                                                        2.2f);

                                                columns
                                                    .RelativeColumn(
                                                        0.8f);

                                                columns
                                                    .RelativeColumn(
                                                        0.7f);

                                                columns
                                                    .RelativeColumn(
                                                        0.8f);

                                                columns
                                                    .RelativeColumn(
                                                        0.8f);

                                                columns
                                                    .RelativeColumn(
                                                        0.8f);
                                            });

                                        table.Header(
                                            header =>
                                            {
                                                HeaderCell(
                                                    header.Cell(),
                                                    "#");

                                                HeaderCell(
                                                    header.Cell(),
                                                    "Exam No.");

                                                HeaderCell(
                                                    header.Cell(),
                                                    "Candidate");

                                                HeaderCell(
                                                    header.Cell(),
                                                    "Examination");

                                                HeaderCell(
                                                    header.Cell(),
                                                    "Score");

                                                HeaderCell(
                                                    header.Cell(),
                                                    "%");

                                                HeaderCell(
                                                    header.Cell(),
                                                    "Pass Mark");

                                                HeaderCell(
                                                    header.Cell(),
                                                    "Outcome");

                                                HeaderCell(
                                                    header.Cell(),
                                                    "Published");
                                            });

                                        var number =
                                            1;

                                        foreach (
                                            var result in
                                            results)
                                        {
                                            BodyCell(
                                                table.Cell(),
                                                number
                                                    .ToString());

                                            BodyCell(
                                                table.Cell(),
                                                result
                                                    .ExaminationNumber);

                                            BodyCell(
                                                table.Cell(),
                                                result
                                                    .CandidateName);

                                            BodyCell(
                                                table.Cell(),
                                                $"{result.ExaminationName} ({result.ExaminationCode})");

                                            BodyCell(
                                                table.Cell(),
                                                $"{result.Score:0.##}/{result.MaximumScore:0.##}");

                                            BodyCell(
                                                table.Cell(),
                                                $"{result.PercentageScore:0.##}%");

                                            BodyCell(
                                                table.Cell(),
                                                $"{result.PassMarkPercentage:0.##}%");

                                            BodyCell(
                                                table.Cell(),
                                                result.HasPassed
                                                    ? "Passed"
                                                    : "Failed");

                                            BodyCell(
                                                table.Cell(),
                                                result.IsResultPublished
                                                    ? "Yes"
                                                    : "No");

                                            number++;
                                        }
                                    });

                            page.Footer()
                                .AlignCenter()
                                .Text(
                                    text =>
                                    {
                                        text.Span(
                                            "Page ");

                                        text.CurrentPageNumber();

                                        text.Span(
                                            " of ");

                                        text.TotalPages();
                                    });
                        });
                });

        var pdfBytes =
            document.GeneratePdf();

        var fileName =
            examinationId.HasValue
                ? $"ExamGuru-Results-{examinationId.Value:N}.pdf"
                : $"ExamGuru-All-Results-{DateTime.UtcNow:yyyyMMdd-HHmmss}.pdf";

        return File(
            pdfBytes,
            "application/pdf",
            fileName);
    }

    // =========================================================
    // ADMIN / STAFF - DOWNLOAD ONE RESULT PDF
    //
    // GET /api/results/{sessionId}/pdf
    // =========================================================

    [HttpGet("{sessionId:guid}/pdf")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator,Invigilator")]
    public async Task<IActionResult> DownloadResultPdf(
        Guid sessionId,
        CancellationToken ct)
    {
        var result =
            await db.ExaminationSessions
                .AsNoTracking()
                .Where(x =>
                    x.Id ==
                    sessionId &&
                    x.Status ==
                    "Submitted")
                .Select(x => new
                {
                    ExaminationName =
                        x.ExaminationCandidate
                            .Examination.Name,

                    ExaminationCode =
                        x.ExaminationCandidate
                            .Examination.Code,

                    ExaminationNumber =
                        x.ExaminationCandidate
                            .Candidate
                            .ExaminationNumber,

                    RegistrationNumber =
                        x.ExaminationCandidate
                            .Candidate
                            .RegistrationNumber,

                    CandidateName =
                        x.ExaminationCandidate
                            .Candidate.FirstName +
                        " " +
                        x.ExaminationCandidate
                            .Candidate.LastName,

                    x.Score,

                    x.MaximumScore,

                    x.PercentageScore,

                    PassMarkPercentage =
                        x.ExaminationCandidate
                            .Examination
                            .PassMarkPercentage,

                    x.HasPassed,

                    x.StartedAtUtc,

                    x.SubmittedAtUtc,

                    x.IsResultPublished,

                    x.ResultPublishedAtUtc
                })
                .SingleOrDefaultAsync(ct);

        if (result is null)
        {
            return NotFound(new
            {
                message =
                    "Submitted examination result was not found."
            });
        }

        var document =
            Document.Create(
                container =>
                {
                    container.Page(
                        page =>
                        {
                            page.Size(
                                PageSizes.A4);

                            page.Margin(
                                40);

                            page.DefaultTextStyle(
                                style =>
                                    style.FontSize(
                                        10));

                            // ---------------------------------
                            // HEADER
                            // ---------------------------------

                            page.Header()
                                .Column(
                                    column =>
                                    {
                                        column.Item()
                                            .AlignCenter()
                                            .Text(
                                                "ExamGuru")
                                            .Bold()
                                            .FontSize(
                                                22);

                                        column.Item()
                                            .AlignCenter()
                                            .Text(
                                                "Candidate Examination Result")
                                            .FontSize(
                                                14);

                                        column.Item()
                                            .PaddingTop(
                                                5)
                                            .LineHorizontal(
                                                1);
                                    });

                            // ---------------------------------
                            // CONTENT
                            // ---------------------------------

                            page.Content()
                                .PaddingVertical(
                                    20)
                                .Column(
                                    column =>
                                    {
                                        column.Spacing(
                                            12);

                                        column.Item()
                                            .Text(
                                                result.ExaminationName)
                                            .FontSize(
                                                16)
                                            .Bold();

                                        column.Item()
                                            .Text(
                                                $"Examination Code: {result.ExaminationCode}");

                                        column.Item()
                                            .LineHorizontal(
                                                0.5f);

                                        column.Item()
                                            .Text(
                                                $"Candidate: {result.CandidateName}");

                                        column.Item()
                                            .Text(
                                                $"Examination Number: {result.ExaminationNumber}");

                                        column.Item()
                                            .Text(
                                                $"Registration Number: {result.RegistrationNumber ?? "—"}");

                                        column.Item()
                                            .LineHorizontal(
                                                0.5f);

                                        column.Item()
                                            .Text(
                                                $"Score: {result.Score:0.##} / {result.MaximumScore:0.##}");

                                        column.Item()
                                            .Text(
                                                $"Percentage: {result.PercentageScore:0.##}%")
                                            .FontSize(
                                                18)
                                            .Bold();

                                        column.Item()
                                            .Text(
                                                $"Pass Mark: {result.PassMarkPercentage:0.##}%");

                                        column.Item()
                                            .Text(
                                                $"Outcome: {(result.HasPassed ? "PASSED" : "FAILED")}")
                                            .Bold()
                                            .FontSize(
                                                14);

                                        column.Item()
                                            .LineHorizontal(
                                                0.5f);

                                        column.Item()
                                            .Text(
                                                $"Started: {FormatPdfDate(result.StartedAtUtc)}");

                                        column.Item()
                                            .Text(
                                                $"Submitted: {FormatPdfDate(result.SubmittedAtUtc)}");

                                        column.Item()
                                            .Text(
                                                $"Publication Status: {(result.IsResultPublished ? "Published" : "Unpublished")}");

                                        if (
                                            result.IsResultPublished &&
                                            result.ResultPublishedAtUtc
                                                .HasValue)
                                        {
                                            column.Item()
                                                .Text(
                                                    $"Published: {FormatPdfDate(result.ResultPublishedAtUtc)}");
                                        }
                                    });

                            // ---------------------------------
                            // FOOTER
                            // ---------------------------------

                            page.Footer()
                                .Column(
                                    column =>
                                    {
                                        column.Item()
                                            .LineHorizontal(
                                                0.5f);

                                        column.Item()
                                            .PaddingTop(
                                                6)
                                            .AlignCenter()
                                            .Text(
                                                "Generated by ExamGuru Examination Management System");
                                    });
                        });
                });

        var bytes =
            document.GeneratePdf();

        var safeExamNumber =
            MakeSafeFileName(
                result.ExaminationNumber);

        return File(
            bytes,
            "application/pdf",
            $"Result-{safeExamNumber}.pdf");
    }

    // =========================================================
    // ADMIN - PUBLISH RESULT
    // PATCH /api/results/{sessionId}/publish
    // =========================================================

    [HttpPatch("{sessionId:guid}/publish")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Publish(
        Guid sessionId,
        CancellationToken ct)
    {
        var session =
            await db.ExaminationSessions
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        sessionId,
                    ct);

        if (session is null)
        {
            return NotFound(
                "Examination result was not found.");
        }

        if (
            !string.Equals(
                session.Status,
                "Submitted",
                StringComparison
                    .OrdinalIgnoreCase))
        {
            return Conflict(
                "Only submitted examination results can be published.");
        }

        if (
            session
                .IsResultPublished)
        {
            return Conflict(
                "This examination result has already been published.");
        }

        session.IsResultPublished =
            true;

        session.ResultPublishedAtUtc =
            DateTime.UtcNow;

        session.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(
            ct);

        return Ok(new
        {
            SessionId =
                session.Id,

            session.IsResultPublished,

            session.ResultPublishedAtUtc,

            Message =
                "Result published successfully."
        });
    }

    // =========================================================
    // ADMIN - UNPUBLISH RESULT
    // PATCH /api/results/{sessionId}/unpublish
    // =========================================================

    [HttpPatch("{sessionId:guid}/unpublish")]
    [Authorize(Roles =
        "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Unpublish(
        Guid sessionId,
        CancellationToken ct)
    {
        var session =
            await db.ExaminationSessions
                .SingleOrDefaultAsync(
                    x =>
                        x.Id ==
                        sessionId,
                    ct);

        if (session is null)
        {
            return NotFound(
                "Examination result was not found.");
        }

        if (
            !session
                .IsResultPublished)
        {
            return Conflict(
                "This examination result is not currently published.");
        }

        session.IsResultPublished =
            false;

        session.ResultPublishedAtUtc =
            null;

        session.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(
            ct);

        return Ok(new
        {
            SessionId =
                session.Id,

            session.IsResultPublished,

            session.ResultPublishedAtUtc,

            Message =
                "Result unpublished successfully."
        });
    }

    // =========================================================
    // PDF HELPERS
    // =========================================================

    private static void HeaderCell(
        IContainer container,
        string text)
    {
        container
            .BorderBottom(
                1)
            .Padding(
                4)
            .Text(
                text)
            .SemiBold();
    }

    private static void BodyCell(
        IContainer container,
        string? text)
    {
        container
            .BorderBottom(
                0.5f)
            .Padding(
                4)
            .Text(
                string.IsNullOrWhiteSpace(
                    text)
                    ? "—"
                    : text);
    }

    private static string FormatPdfDate(
        DateTime? value)
    {
        if (!value.HasValue)
        {
            return "—";
        }

        return value.Value
            .ToString(
                "dd MMM yyyy HH:mm 'UTC'");
    }

    private static string MakeSafeFileName(
        string value)
    {
        if (
            string.IsNullOrWhiteSpace(
                value))
        {
            return "Candidate";
        }

        var invalidCharacters =
            Path.GetInvalidFileNameChars();

        var safeValue =
            new string(
                value
                    .Where(
                        character =>
                            !invalidCharacters
                                .Contains(
                                    character))
                    .ToArray());

        return string.IsNullOrWhiteSpace(
                safeValue)
            ? "Candidate"
            : safeValue;
    }
}
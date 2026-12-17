using System.Globalization;
using System.Text;
using ClosedXML.Excel;
using ExamGuru.Domain.Entities;
using ExamGuru.Domain.Enums;
using ExamGuru.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Api.Controllers;

[ApiController]
[Route("api/candidates")]
[Authorize]
public sealed class CandidatesController(
    ExamGuruDbContext db,
    IPasswordHasher<Candidate> passwordHasher)
    : ControllerBase
{
    // =========================================================
    // GET ALL CANDIDATES
    // =========================================================

    [HttpGet]
    public async Task<IActionResult> GetAll(
        CancellationToken ct)
    {
        var candidates = await db.Candidates
            .AsNoTracking()
            .OrderBy(x => x.FirstName)
            .ThenBy(x => x.LastName)
            .Select(x => new
            {
                x.Id,
                x.ExaminationNumber,
                x.RegistrationNumber,
                x.FirstName,
                x.MiddleName,
                x.LastName,
                x.PhoneNumber,
                x.EmailAddress,
                x.Status,
                x.EligibilityStatus,
                x.MustChangePassword
            })
            .ToListAsync(ct);

        return Ok(candidates);
    }

    // =========================================================
    // CREATE ONE CANDIDATE
    // =========================================================

    [HttpPost]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> Create(
        CreateCandidateRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(
                request.ExaminationNumber))
        {
            return BadRequest(
                "Examination number is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.FirstName))
        {
            return BadRequest(
                "First name is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.LastName))
        {
            return BadRequest(
                "Last name is required.");
        }

        if (string.IsNullOrWhiteSpace(
                request.Password))
        {
            return BadRequest(
                "Initial candidate password is required.");
        }

        if (request.Password.Length < 4)
        {
            return BadRequest(
                "Candidate password must contain at least 4 characters.");
        }

        var examinationNumber =
            request.ExaminationNumber
                .Trim()
                .ToUpperInvariant();

        var examinationNumberExists =
            await db.Candidates.AnyAsync(
                x =>
                    x.ExaminationNumber ==
                    examinationNumber,
                ct);

        if (examinationNumberExists)
        {
            return Conflict(
                "A candidate with this examination number already exists.");
        }

        var registrationNumber =
            CleanOptional(
                request.RegistrationNumber);

        if (!string.IsNullOrWhiteSpace(
                registrationNumber))
        {
            var normalizedRegistration =
                registrationNumber
                    .ToUpperInvariant();

            var registrationExists =
                await db.Candidates.AnyAsync(
                    x =>
                        x.RegistrationNumber != null &&
                        x.RegistrationNumber
                            .ToUpper() ==
                        normalizedRegistration,
                    ct);

            if (registrationExists)
            {
                return Conflict(
                    "A candidate with this registration number already exists.");
            }
        }

        var institutionExists =
            await db.Institutions.AnyAsync(
                x =>
                    x.Id ==
                    request.InstitutionId &&
                    x.IsActive,
                ct);

        if (!institutionExists)
        {
            return BadRequest(
                "Institution does not exist or is inactive.");
        }

        var programmeExists =
            await db.Programmes.AnyAsync(
                x =>
                    x.Id ==
                    request.ProgrammeId &&
                    x.IsActive,
                ct);

        if (!programmeExists)
        {
            return BadRequest(
                "Programme does not exist or is inactive.");
        }

        var examinationPeriodExists =
            await db.ExaminationPeriods.AnyAsync(
                x =>
                    x.Id ==
                    request.ExaminationPeriodId,
                ct);

        if (!examinationPeriodExists)
        {
            return BadRequest(
                "Examination period does not exist.");
        }

        var candidate =
            new Candidate
            {
                ExaminationNumber =
                    examinationNumber,

                RegistrationNumber =
                    registrationNumber,

                FirstName =
                    request.FirstName.Trim(),

                MiddleName =
                    CleanOptional(
                        request.MiddleName),

                LastName =
                    request.LastName.Trim(),

                Gender =
                    CleanOptional(
                        request.Gender),

                PhoneNumber =
                    CleanOptional(
                        request.PhoneNumber),

                EmailAddress =
                    CleanOptional(
                        request.EmailAddress),

                InstitutionId =
                    request.InstitutionId,

                ProgrammeId =
                    request.ProgrammeId,

                ExaminationPeriodId =
                    request.ExaminationPeriodId,

                EligibilityStatus =
                    CandidateEligibilityStatus
                        .PendingReview,

                Status =
                    "Active",

                MustChangePassword = false
            };

        candidate.PasswordHash =
            passwordHasher.HashPassword(
                candidate,
                request.Password);

        db.Candidates.Add(
            candidate);

        await db.SaveChangesAsync(
            ct);

        return Ok(new
        {
            candidate.Id,
            candidate.ExaminationNumber,
            candidate.RegistrationNumber,
            candidate.FirstName,
            candidate.MiddleName,
            candidate.LastName,
            candidate.Gender,
            candidate.PhoneNumber,
            candidate.EmailAddress,
            candidate.InstitutionId,
            candidate.ProgrammeId,
            candidate.ExaminationPeriodId,
            candidate.EligibilityStatus,
            candidate.Status,
            candidate.MustChangePassword
        });
    }

    // =========================================================
    // BULK IMPORT CANDIDATES
    //
    // POST /api/candidates/import
    //
    // Supports:
    // - .xlsx
    // - .csv
    // =========================================================

    [HttpPost("import")]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator")]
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
                    "Select a CSV or Excel file to import."
            });
        }

        var extension =
            Path.GetExtension(
                    file.FileName)
                .ToLowerInvariant();

        if (extension != ".csv" &&
            extension != ".xlsx")
        {
            return BadRequest(new
            {
                message =
                    "Only .csv and .xlsx files are supported."
            });
        }

        // -----------------------------------------------------
        // LOAD REFERENCE DATA
        // -----------------------------------------------------

        var institutions =
            await db.Institutions
                .AsNoTracking()
                .Where(x =>
                    x.IsActive)
                .ToListAsync(ct);

        var programmes =
            await db.Programmes
                .AsNoTracking()
                .Where(x =>
                    x.IsActive)
                .ToListAsync(ct);

        var periods =
            await db.ExaminationPeriods
                .AsNoTracking()
                .ToListAsync(ct);

        var existingExaminationNumbers =
            await db.Candidates
                .AsNoTracking()
                .Select(x =>
                    x.ExaminationNumber)
                .ToListAsync(ct);

        var existingExaminationNumberSet =
            new HashSet<string>(
                existingExaminationNumbers
                    .Where(x =>
                        !string.IsNullOrWhiteSpace(
                            x))
                    .Select(x =>
                        x.Trim()
                            .ToUpperInvariant()),
                StringComparer.OrdinalIgnoreCase);

        var existingRegistrationNumbers =
            await db.Candidates
                .AsNoTracking()
                .Where(x =>
                    x.RegistrationNumber != null)
                .Select(x =>
                    x.RegistrationNumber!)
                .ToListAsync(ct);

        var existingRegistrationNumberSet =
            new HashSet<string>(
                existingRegistrationNumbers
                    .Where(x =>
                        !string.IsNullOrWhiteSpace(
                            x))
                    .Select(x =>
                        x.Trim()
                            .ToUpperInvariant()),
                StringComparer.OrdinalIgnoreCase);

        // -----------------------------------------------------
        // READ FILE
        // -----------------------------------------------------

        List<CandidateImportRow> rows;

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
                    "The import file could not be read.",

                detail =
                    ex.Message
            });
        }

        if (rows.Count == 0)
        {
            return BadRequest(new
            {
                message =
                    "The import file does not contain any candidate records."
            });
        }

        if (rows.Count > 10_000)
        {
            return BadRequest(new
            {
                message =
                    "A maximum of 10,000 candidates can be imported in one file."
            });
        }

        var imported =
            new List<CandidateImportSuccess>();

        var rejected =
            new List<CandidateImportFailure>();

        var numbersInCurrentFile =
            new HashSet<string>(
                StringComparer.OrdinalIgnoreCase);

        var registrationsInCurrentFile =
            new HashSet<string>(
                StringComparer.OrdinalIgnoreCase);

        // -----------------------------------------------------
        // VALIDATE EACH ROW
        // -----------------------------------------------------

        foreach (var row in rows)
        {
            var errors =
                new List<string>();

            var examinationNumber =
                row.ExaminationNumber
                    .Trim()
                    .ToUpperInvariant();

            var registrationNumber =
                CleanOptional(
                    row.RegistrationNumber);

            if (string.IsNullOrWhiteSpace(
                    examinationNumber))
            {
                errors.Add(
                    "Examination number is required.");
            }

            if (string.IsNullOrWhiteSpace(
                    row.FirstName))
            {
                errors.Add(
                    "First name is required.");
            }

            if (string.IsNullOrWhiteSpace(
                    row.LastName))
            {
                errors.Add(
                    "Last name is required.");
            }

            if (string.IsNullOrWhiteSpace(
                    row.InstitutionCode))
            {
                errors.Add(
                    "Institution code is required.");
            }

            if (string.IsNullOrWhiteSpace(
                    row.ProgrammeCode))
            {
                errors.Add(
                    "Programme code is required.");
            }

            if (string.IsNullOrWhiteSpace(
                    row.ExaminationPeriodName))
            {
                errors.Add(
                    "Examination period name is required.");
            }

            if (row.ExaminationPeriodYear <= 0)
            {
                errors.Add(
                    "Examination period year is required.");
            }

            if (string.IsNullOrWhiteSpace(
                    row.InitialPassword))
            {
                errors.Add(
                    "Initial password is required.");
            }
            else if (
                row.InitialPassword.Length < 4)
            {
                errors.Add(
                    "Initial password must contain at least 4 characters.");
            }

            // -------------------------------------------------
            // EXAMINATION NUMBER DUPLICATES
            // -------------------------------------------------

            if (!string.IsNullOrWhiteSpace(
                    examinationNumber))
            {
                if (existingExaminationNumberSet
                    .Contains(
                        examinationNumber))
                {
                    errors.Add(
                        "Examination number already exists.");
                }

                if (!numbersInCurrentFile.Add(
                        examinationNumber))
                {
                    errors.Add(
                        "Examination number is duplicated within the import file.");
                }
            }

            // -------------------------------------------------
            // REGISTRATION NUMBER DUPLICATES
            // -------------------------------------------------

            if (!string.IsNullOrWhiteSpace(
                    registrationNumber))
            {
                var normalizedRegistration =
                    registrationNumber
                        .ToUpperInvariant();

                if (existingRegistrationNumberSet
                    .Contains(
                        normalizedRegistration))
                {
                    errors.Add(
                        "Registration number already exists.");
                }

                if (!registrationsInCurrentFile.Add(
                        normalizedRegistration))
                {
                    errors.Add(
                        "Registration number is duplicated within the import file.");
                }
            }

            // -------------------------------------------------
            // INSTITUTION
            // -------------------------------------------------

            Institution? institution =
                null;

            if (!string.IsNullOrWhiteSpace(
                    row.InstitutionCode))
            {
                institution =
                    institutions
                        .FirstOrDefault(x =>
                            string.Equals(
                                x.Code.Trim(),
                                row.InstitutionCode.Trim(),
                                StringComparison.OrdinalIgnoreCase));

                if (institution is null)
                {
                    errors.Add(
                        $"Institution code '{row.InstitutionCode}' was not found or is inactive.");
                }
            }

            // -------------------------------------------------
            // PROGRAMME
            // -------------------------------------------------

            Programme? programme =
                null;

            if (!string.IsNullOrWhiteSpace(
                    row.ProgrammeCode))
            {
                programme =
                    programmes
                        .FirstOrDefault(x =>
                            string.Equals(
                                x.Code.Trim(),
                                row.ProgrammeCode.Trim(),
                                StringComparison.OrdinalIgnoreCase));

                if (programme is null)
                {
                    errors.Add(
                        $"Programme code '{row.ProgrammeCode}' was not found or is inactive.");
                }
            }

            // -------------------------------------------------
            // EXAMINATION PERIOD
            // -------------------------------------------------

            ExaminationPeriod? period =
                null;

            if (!string.IsNullOrWhiteSpace(
                    row.ExaminationPeriodName) &&
                row.ExaminationPeriodYear > 0)
            {
                period =
                    periods
                        .FirstOrDefault(x =>
                            x.Year ==
                                row.ExaminationPeriodYear &&
                            string.Equals(
                                x.Name.Trim(),
                                row.ExaminationPeriodName.Trim(),
                                StringComparison.OrdinalIgnoreCase));

                if (period is null)
                {
                    errors.Add(
                        $"Examination period '{row.ExaminationPeriodName}' for {row.ExaminationPeriodYear} was not found.");
                }
            }

            // -------------------------------------------------
            // REJECT INVALID ROW
            // -------------------------------------------------

            if (errors.Count > 0)
            {
                rejected.Add(
                    new CandidateImportFailure
                    {
                        RowNumber =
                            row.RowNumber,

                        ExaminationNumber =
                            examinationNumber,

                        CandidateName =
                            BuildCandidateName(
                                row.FirstName,
                                row.MiddleName,
                                row.LastName),

                        Errors =
                            errors
                    });

                continue;
            }

            // -------------------------------------------------
            // CREATE VALID CANDIDATE
            // -------------------------------------------------

            var candidate =
                new Candidate
                {
                    ExaminationNumber =
                        examinationNumber,

                    RegistrationNumber =
                        registrationNumber,

                    FirstName =
                        row.FirstName.Trim(),

                    MiddleName =
                        CleanOptional(
                            row.MiddleName),

                    LastName =
                        row.LastName.Trim(),

                    Gender =
                        CleanOptional(
                            row.Gender),

                    PhoneNumber =
                        CleanOptional(
                            row.PhoneNumber),

                    EmailAddress =
                        CleanOptional(
                            row.EmailAddress),

                    InstitutionId =
                        institution!.Id,

                    ProgrammeId =
                        programme!.Id,

                    ExaminationPeriodId =
                        period!.Id,

                    EligibilityStatus =
                        CandidateEligibilityStatus
                            .PendingReview,

                    Status =
                        "Active",

                    MustChangePassword = false
                };

            candidate.PasswordHash =
                passwordHasher.HashPassword(
                    candidate,
                    row.InitialPassword);

            db.Candidates.Add(
                candidate);

            existingExaminationNumberSet.Add(
                examinationNumber);

            if (!string.IsNullOrWhiteSpace(
                    registrationNumber))
            {
                existingRegistrationNumberSet.Add(
                    registrationNumber
                        .ToUpperInvariant());
            }

            imported.Add(
                new CandidateImportSuccess
                {
                    RowNumber =
                        row.RowNumber,

                    Candidate =
                        candidate
                });
        }

        // -----------------------------------------------------
        // SAVE VALID RECORDS
        // -----------------------------------------------------

        if (imported.Count > 0)
        {
            try
            {
                await db.SaveChangesAsync(
                    ct);
            }
            catch (DbUpdateException ex)
            {
                return Conflict(new
                {
                    message =
                        "The candidate import could not be completed because the database rejected one or more records.",

                    detail =
                        ex.InnerException?.Message ??
                        ex.Message
                });
            }
        }

        // -----------------------------------------------------
        // RETURN SUMMARY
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

            successfulCandidates =
                imported.Select(x => new
                {
                    x.RowNumber,

                    x.Candidate.Id,

                    x.Candidate.ExaminationNumber,

                    x.Candidate.RegistrationNumber,

                    CandidateName =
                        BuildCandidateName(
                            x.Candidate.FirstName,
                            x.Candidate.MiddleName,
                            x.Candidate.LastName),

                    x.Candidate.MustChangePassword
                }),

            rejectedRows =
                rejected.Select(x => new
                {
                    x.RowNumber,
                    x.ExaminationNumber,
                    x.CandidateName,
                    x.Errors
                }),

            message =
                rejected.Count == 0
                    ? $"{imported.Count} candidate(s) imported successfully."
                    : $"{imported.Count} candidate(s) imported successfully and {rejected.Count} row(s) were rejected."
        });
    }

    // =========================================================
    // CHANGE CANDIDATE ELIGIBILITY
    // =========================================================

    [HttpPatch("{id:guid}/eligibility")]
    [Authorize(
        Roles =
            "SuperAdministrator,CentreAdministrator")]
    public async Task<IActionResult> ChangeEligibility(
        Guid id,
        ChangeCandidateEligibilityRequest request,
        CancellationToken ct)
    {
        var candidate =
            await db.Candidates
                .SingleOrDefaultAsync(
                    x =>
                        x.Id == id,
                    ct);

        if (candidate is null)
        {
            return NotFound(
                "Candidate was not found.");
        }

        if (!Enum.IsDefined(
                typeof(
                    CandidateEligibilityStatus),
                request.EligibilityStatus))
        {
            return BadRequest(
                "Invalid candidate eligibility status.");
        }

        candidate.EligibilityStatus =
            request.EligibilityStatus;

        candidate.UpdatedAtUtc =
            DateTime.UtcNow;

        await db.SaveChangesAsync(
            ct);

        return Ok(new
        {
            candidate.Id,
            candidate.ExaminationNumber,
            candidate.FirstName,
            candidate.MiddleName,
            candidate.LastName,
            candidate.EligibilityStatus,
            candidate.Status,
            candidate.UpdatedAtUtc
        });
    }

    // =========================================================
    // EXCEL READER
    //
    // Searches ALL worksheets and ALL used rows until it finds
    // a valid candidate import header row.
    // =========================================================

    private static List<CandidateImportRow>
        ReadExcelRows(
            Stream stream)
    {
        using var workbook =
            new XLWorkbook(
                stream);

        if (!workbook.Worksheets.Any())
        {
            throw new InvalidOperationException(
                "The Excel workbook does not contain any worksheets.");
        }

        var requiredHeaders =
            GetRequiredHeaders();

        IXLWorksheet? selectedWorksheet =
            null;

        IXLRow? selectedHeaderRow =
            null;

        Dictionary<string, int>? selectedHeaders =
            null;

        // -----------------------------------------------------
        // SEARCH EVERY SHEET AND EVERY USED ROW
        // -----------------------------------------------------

        foreach (
            var worksheet
            in workbook.Worksheets)
        {
            var firstUsedRow =
                worksheet.FirstRowUsed();

            var lastUsedRow =
                worksheet.LastRowUsed();

            if (firstUsedRow is null ||
                lastUsedRow is null)
            {
                continue;
            }

            for (
                var rowNumber =
                    firstUsedRow.RowNumber();
                rowNumber <=
                    lastUsedRow.RowNumber();
                rowNumber++)
            {
                var possibleHeaderRow =
                    worksheet.Row(
                        rowNumber);

                var possibleHeaders =
                    BuildExcelHeaderMap(
                        possibleHeaderRow);

                if (possibleHeaders.Count == 0)
                {
                    continue;
                }

                var containsAllRequired =
                    requiredHeaders.All(
                        possibleHeaders.ContainsKey);

                if (!containsAllRequired)
                {
                    continue;
                }

                selectedWorksheet =
                    worksheet;

                selectedHeaderRow =
                    possibleHeaderRow;

                selectedHeaders =
                    possibleHeaders;

                break;
            }

            if (selectedWorksheet is not null)
            {
                break;
            }
        }

        // -----------------------------------------------------
        // COULD NOT FIND VALID HEADER ROW
        // -----------------------------------------------------

        if (selectedWorksheet is null ||
            selectedHeaderRow is null ||
            selectedHeaders is null)
        {
            var bestMatchCount =
                -1;

            Dictionary<string, int>
                bestHeaders =
                    new(
                        StringComparer.OrdinalIgnoreCase);

            string? bestWorksheet =
                null;

            int? bestRow =
                null;

            foreach (
                var worksheet
                in workbook.Worksheets)
            {
                var firstUsedRow =
                    worksheet.FirstRowUsed();

                var lastUsedRow =
                    worksheet.LastRowUsed();

                if (firstUsedRow is null ||
                    lastUsedRow is null)
                {
                    continue;
                }

                for (
                    var rowNumber =
                        firstUsedRow.RowNumber();
                    rowNumber <=
                        lastUsedRow.RowNumber();
                    rowNumber++)
                {
                    var possibleHeaders =
                        BuildExcelHeaderMap(
                            worksheet.Row(
                                rowNumber));

                    var matchCount =
                        requiredHeaders.Count(
                            possibleHeaders
                                .ContainsKey);

                    if (matchCount >
                        bestMatchCount)
                    {
                        bestMatchCount =
                            matchCount;

                        bestHeaders =
                            possibleHeaders;

                        bestWorksheet =
                            worksheet.Name;

                        bestRow =
                            rowNumber;
                    }
                }
            }

            var missing =
                requiredHeaders
                    .Where(x =>
                        !bestHeaders.ContainsKey(
                            x))
                    .Select(
                        GetFriendlyHeaderName)
                    .ToArray();

            var message =
                "A valid candidate import header row could not be found.";

            if (missing.Length > 0)
            {
                message +=
                    " Missing required column(s): " +
                    string.Join(
                        ", ",
                        missing) +
                    ".";
            }

            if (!string.IsNullOrWhiteSpace(
                    bestWorksheet) &&
                bestRow.HasValue)
            {
                message +=
                    $" The closest matching row was row {bestRow.Value} on worksheet '{bestWorksheet}'.";
            }

            throw new InvalidOperationException(
                message);
        }

        ValidateRequiredHeaders(
            selectedHeaders.Keys);

        var result =
            new List<CandidateImportRow>();

        var lastDataRow =
            selectedWorksheet
                .LastRowUsed()
                ?.RowNumber()
            ?? selectedHeaderRow.RowNumber();

        // -----------------------------------------------------
        // READ ROWS AFTER THE HEADER
        // -----------------------------------------------------

        for (
            var rowNumber =
                selectedHeaderRow.RowNumber() + 1;
            rowNumber <= lastDataRow;
            rowNumber++)
        {
            var row =
                selectedWorksheet.Row(
                    rowNumber);

            string Get(
                string header)
            {
                if (!selectedHeaders.TryGetValue(
                        header,
                        out var column))
                {
                    return string.Empty;
                }

                return row
                    .Cell(column)
                    .GetFormattedString()
                    .Trim();
            }

            var candidateRow =
                new CandidateImportRow
                {
                    RowNumber =
                        rowNumber,

                    ExaminationNumber =
                        Get(
                            "examinationnumber"),

                    RegistrationNumber =
                        Get(
                            "registrationnumber"),

                    FirstName =
                        Get(
                            "firstname"),

                    MiddleName =
                        Get(
                            "middlename"),

                    LastName =
                        Get(
                            "lastname"),

                    Gender =
                        Get(
                            "gender"),

                    PhoneNumber =
                        Get(
                            "phonenumber"),

                    EmailAddress =
                        Get(
                            "emailaddress"),

                    InstitutionCode =
                        Get(
                            "institutioncode"),

                    ProgrammeCode =
                        Get(
                            "programmecode"),

                    ExaminationPeriodName =
                        Get(
                            "examinationperiodname"),

                    InitialPassword =
                        Get(
                            "initialpassword")
                };

            var yearValue =
                Get(
                    "examinationperiodyear");

            if (int.TryParse(
                    yearValue,
                    NumberStyles.Integer,
                    CultureInfo.InvariantCulture,
                    out var year))
            {
                candidateRow
                    .ExaminationPeriodYear =
                    year;
            }
            else if (double.TryParse(
                         yearValue,
                         NumberStyles.Any,
                         CultureInfo.InvariantCulture,
                         out var numericYear))
            {
                candidateRow
                    .ExaminationPeriodYear =
                    Convert.ToInt32(
                        numericYear);
            }

            if (IsCandidateImportRowEmpty(
                    candidateRow))
            {
                continue;
            }

            result.Add(
                candidateRow);
        }

        return result;
    }

    // =========================================================
    // CSV READER
    // =========================================================

    private static List<CandidateImportRow>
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

        // -----------------------------------------------------
        // SEARCH FOR HEADER ROW
        //
        // This also makes CSV files tolerant of introductory
        // lines before the actual headers.
        // -----------------------------------------------------

        var requiredHeaders =
            GetRequiredHeaders();

        string[]? headers =
            null;

        var headerRecordIndex =
            -1;

        for (
            var index = 0;
            index < records.Count;
            index++)
        {
            var possibleHeaders =
                records[index]
                    .Select(
                        NormalizeHeader)
                    .ToArray();

            if (requiredHeaders.All(
                    required =>
                        possibleHeaders.Contains(
                            required,
                            StringComparer.OrdinalIgnoreCase)))
            {
                headers =
                    possibleHeaders;

                headerRecordIndex =
                    index;

                break;
            }
        }

        if (headers is null ||
            headerRecordIndex < 0)
        {
            throw new InvalidOperationException(
                "A valid candidate import header row could not be found in the CSV file.");
        }

        ValidateRequiredHeaders(
            headers);

        var result =
            new List<CandidateImportRow>();

        for (
            var index =
                headerRecordIndex + 1;
            index < records.Count;
            index++)
        {
            var values =
                records[index];

            if (values.All(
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
                            string.Equals(
                                x,
                                header,
                                StringComparison.OrdinalIgnoreCase));

                if (column < 0 ||
                    column >= values.Count)
                {
                    return string.Empty;
                }

                return values[column]
                    .Trim();
            }

            var row =
                new CandidateImportRow
                {
                    RowNumber =
                        index + 1,

                    ExaminationNumber =
                        Get(
                            "examinationnumber"),

                    RegistrationNumber =
                        Get(
                            "registrationnumber"),

                    FirstName =
                        Get(
                            "firstname"),

                    MiddleName =
                        Get(
                            "middlename"),

                    LastName =
                        Get(
                            "lastname"),

                    Gender =
                        Get(
                            "gender"),

                    PhoneNumber =
                        Get(
                            "phonenumber"),

                    EmailAddress =
                        Get(
                            "emailaddress"),

                    InstitutionCode =
                        Get(
                            "institutioncode"),

                    ProgrammeCode =
                        Get(
                            "programmecode"),

                    ExaminationPeriodName =
                        Get(
                            "examinationperiodname"),

                    InitialPassword =
                        Get(
                            "initialpassword")
                };

            if (int.TryParse(
                    Get(
                        "examinationperiodyear"),
                    NumberStyles.Integer,
                    CultureInfo.InvariantCulture,
                    out var year))
            {
                row.ExaminationPeriodYear =
                    year;
            }

            if (IsCandidateImportRowEmpty(
                    row))
            {
                continue;
            }

            result.Add(
                row);
        }

        return result;
    }

    // =========================================================
    // CSV PARSER
    //
    // Handles:
    // "text, with comma"
    // "text ""with quotes"""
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
                // Ignore carriage return.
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
            var cell
            in row.CellsUsed())
        {
            var header =
                NormalizeHeader(
                    cell.GetFormattedString());

            if (string.IsNullOrWhiteSpace(
                    header))
            {
                continue;
            }

            result[header] =
                cell.Address
                    .ColumnNumber;
        }

        return result;
    }

    // =========================================================
    // REQUIRED HEADERS
    // =========================================================

    private static string[]
        GetRequiredHeaders()
    {
        return
        [
            "examinationnumber",
            "firstname",
            "lastname",
            "institutioncode",
            "programmecode",
            "examinationperiodname",
            "examinationperiodyear",
            "initialpassword"
        ];
    }

    // =========================================================
    // HEADER VALIDATION
    // =========================================================

    private static void
        ValidateRequiredHeaders(
            IEnumerable<string> headers)
    {
        var available =
            new HashSet<string>(
                headers.Select(
                    NormalizeHeader),
                StringComparer.OrdinalIgnoreCase);

        var required =
            GetRequiredHeaders();

        var missing =
            required
                .Where(x =>
                    !available.Contains(
                        x))
                .Select(
                    GetFriendlyHeaderName)
                .ToArray();

        if (missing.Length > 0)
        {
            throw new InvalidOperationException(
                "The import file is missing required column(s): " +
                string.Join(
                    ", ",
                    missing) +
                ".");
        }
    }

    // =========================================================
    // FRIENDLY HEADER NAMES
    // =========================================================

    private static string
        GetFriendlyHeaderName(
            string normalizedHeader)
    {
        return normalizedHeader switch
        {
            "examinationnumber" =>
                "Examination Number",

            "registrationnumber" =>
                "Registration Number",

            "firstname" =>
                "First Name",

            "middlename" =>
                "Middle Name",

            "lastname" =>
                "Last Name",

            "gender" =>
                "Gender",

            "phonenumber" =>
                "Phone Number",

            "emailaddress" =>
                "Email Address",

            "institutioncode" =>
                "Institution Code",

            "programmecode" =>
                "Programme Code",

            "examinationperiodname" =>
                "Examination Period Name",

            "examinationperiodyear" =>
                "Examination Period Year",

            "initialpassword" =>
                "Initial Password",

            _ =>
                normalizedHeader
        };
    }

    // =========================================================
    // NORMALIZE HEADER
    //
    // Accepts:
    //
    // Examination Number
    // ExaminationNumber
    // examination_number
    // examination-number
    //
    // All become:
    // examinationnumber
    // =========================================================

    private static string NormalizeHeader(
        string value)
    {
        if (string.IsNullOrWhiteSpace(
                value))
        {
            return string.Empty;
        }

        var normalized =
            new string(
                value
                    .Trim()
                    .Trim('\uFEFF')
                    .ToLowerInvariant()
                    .Where(
                        char.IsLetterOrDigit)
                    .ToArray());

        return normalized;
    }

    // =========================================================
    // EMPTY IMPORT ROW CHECK
    // =========================================================

    private static bool
        IsCandidateImportRowEmpty(
            CandidateImportRow row)
    {
        return
            string.IsNullOrWhiteSpace(
                row.ExaminationNumber) &&

            string.IsNullOrWhiteSpace(
                row.RegistrationNumber) &&

            string.IsNullOrWhiteSpace(
                row.FirstName) &&

            string.IsNullOrWhiteSpace(
                row.MiddleName) &&

            string.IsNullOrWhiteSpace(
                row.LastName) &&

            string.IsNullOrWhiteSpace(
                row.Gender) &&

            string.IsNullOrWhiteSpace(
                row.PhoneNumber) &&

            string.IsNullOrWhiteSpace(
                row.EmailAddress) &&

            string.IsNullOrWhiteSpace(
                row.InstitutionCode) &&

            string.IsNullOrWhiteSpace(
                row.ProgrammeCode) &&

            string.IsNullOrWhiteSpace(
                row.ExaminationPeriodName) &&

            row.ExaminationPeriodYear <= 0 &&

            string.IsNullOrWhiteSpace(
                row.InitialPassword);
    }

    // =========================================================
    // GENERAL HELPERS
    // =========================================================

    private static string? CleanOptional(
        string? value)
    {
        return string.IsNullOrWhiteSpace(
                value)
            ? null
            : value.Trim();
    }

    private static string BuildCandidateName(
        string? firstName,
        string? middleName,
        string? lastName)
    {
        return string.Join(
            " ",
            new[]
            {
                firstName,
                middleName,
                lastName
            }
            .Where(x =>
                !string.IsNullOrWhiteSpace(
                    x))
            .Select(x =>
                x!.Trim()));
    }
}

// =============================================================
// REQUEST MODELS
// =============================================================

public sealed class CreateCandidateRequest
{
    public string ExaminationNumber { get; set; }
        = string.Empty;

    public string? RegistrationNumber { get; set; }

    public string FirstName { get; set; }
        = string.Empty;

    public string? MiddleName { get; set; }

    public string LastName { get; set; }
        = string.Empty;

    public string? Gender { get; set; }

    public string? PhoneNumber { get; set; }

    public string? EmailAddress { get; set; }

    public Guid InstitutionId { get; set; }

    public Guid ProgrammeId { get; set; }

    public Guid ExaminationPeriodId { get; set; }

    public string Password { get; set; }
        = string.Empty;
}

public sealed class ChangeCandidateEligibilityRequest
{
    public CandidateEligibilityStatus EligibilityStatus
    {
        get;
        set;
    }
}

// =============================================================
// IMPORT MODELS
// =============================================================

public sealed class CandidateImportRow
{
    public int RowNumber { get; set; }

    public string ExaminationNumber { get; set; }
        = string.Empty;

    public string RegistrationNumber { get; set; }
        = string.Empty;

    public string FirstName { get; set; }
        = string.Empty;

    public string MiddleName { get; set; }
        = string.Empty;

    public string LastName { get; set; }
        = string.Empty;

    public string Gender { get; set; }
        = string.Empty;

    public string PhoneNumber { get; set; }
        = string.Empty;

    public string EmailAddress { get; set; }
        = string.Empty;

    public string InstitutionCode { get; set; }
        = string.Empty;

    public string ProgrammeCode { get; set; }
        = string.Empty;

    public string ExaminationPeriodName { get; set; }
        = string.Empty;

    public int ExaminationPeriodYear { get; set; }

    public string InitialPassword { get; set; }
        = string.Empty;
}

public sealed class CandidateImportFailure
{
    public int RowNumber { get; set; }

    public string ExaminationNumber { get; set; }
        = string.Empty;

    public string CandidateName { get; set; }
        = string.Empty;

    public List<string> Errors { get; set; }
        = [];
}

public sealed class CandidateImportSuccess
{
    public int RowNumber { get; set; }

    public Candidate Candidate { get; set; }
        = null!;
}

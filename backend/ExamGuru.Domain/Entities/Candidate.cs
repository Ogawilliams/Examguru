using ExamGuru.Domain.Common;
using ExamGuru.Domain.Enums;

namespace ExamGuru.Domain.Entities;

public sealed class Candidate : BaseEntity
{
    public string ExaminationNumber { get; set; } = string.Empty;

    public string? RegistrationNumber { get; set; }

    public string FirstName { get; set; } = string.Empty;

    public string? MiddleName { get; set; }

    public string LastName { get; set; } = string.Empty;

    public string? Gender { get; set; }

    public DateOnly? DateOfBirth { get; set; }

    public string? PhoneNumber { get; set; }

    public string? EmailAddress { get; set; }

    public string? Nationality { get; set; }

    public string? StateOfOrigin { get; set; }

    public string? LocalGovernmentArea { get; set; }

    public string? HomeAddress { get; set; }

    public int? GraduationYear { get; set; }

    public Guid InstitutionId { get; set; }

    public Institution Institution { get; set; } = null!;

    public Guid ProgrammeId { get; set; }

    public Programme Programme { get; set; } = null!;

    public Guid ExaminationPeriodId { get; set; }

    public ExaminationPeriod ExaminationPeriod { get; set; } = null!;

    public CandidateEligibilityStatus EligibilityStatus { get; set; }
        = CandidateEligibilityStatus.PendingReview;

    public string Status { get; set; } = "Active";

    public string PasswordHash { get; set; } = string.Empty;

    public bool MustChangePassword { get; set; } = true;

    public CandidatePhoto? Photo { get; set; }
}
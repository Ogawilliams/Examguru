using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class ExaminationSession : BaseEntity
{
    public Guid ExaminationCandidateId { get; set; }

    public ExaminationCandidate ExaminationCandidate { get; set; }
        = null!;

    public DateTime StartedAtUtc { get; set; }

    public DateTime ExpiresAtUtc { get; set; }

    public DateTime? SubmittedAtUtc { get; set; }

    public string Status { get; set; }
        = "NotStarted";

    public decimal Score { get; set; }

    public decimal MaximumScore { get; set; }

    public decimal PercentageScore { get; set; }

    public bool HasPassed { get; set; }

    public bool IsResultPublished { get; set; }
        = false;

    public DateTime? ResultPublishedAtUtc { get; set; }

    // =========================================================
    // LIVE MONITORING / WORKSTATION INFORMATION
    // =========================================================

    public string? ClientIpAddress { get; set; }

    public string? ClientUserAgent { get; set; }

    public string? WorkstationIdentifier { get; set; }

    public DateTime? LastActivityAtUtc { get; set; }

    // =========================================================
    // EXAMINATION RESET / RECOVERY AUDIT
    // =========================================================

    public int ResetCount { get; set; }

    public DateTime? LastResetAtUtc { get; set; }

    public string? LastResetReason { get; set; }

    public string? LastResetBy { get; set; }

    // =========================================================
    // NAVIGATION
    // =========================================================

    public ICollection<ExaminationSessionQuestion> SessionQuestions
        { get; set; }
        = new List<ExaminationSessionQuestion>();

    public ICollection<CandidateAnswer> Answers
        { get; set; }
        = new List<CandidateAnswer>();
}
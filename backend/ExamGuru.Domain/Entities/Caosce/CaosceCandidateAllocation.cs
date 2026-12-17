using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class CaosceCandidateAllocation : BaseEntity
{
    // =========================================================
    // CAOSCE EXAMINATION
    // =========================================================

    public Guid CaosceExaminationId { get; set; }

    public CaosceExamination CaosceExamination { get; set; }
        = null!;

    // =========================================================
    // CANDIDATE
    // =========================================================

    public Guid CandidateId { get; set; }

    public Candidate Candidate { get; set; }
        = null!;

    // =========================================================
    // EXAMINATION PROGRESS
    //
    // Expected values:
    // Pending
    // InProgress
    // Completed
    // =========================================================

    public string Status { get; set; }
        = "Pending";

    // =========================================================
    // OVERALL CAOSCE RESULT
    //
    // These values are calculated from all completed
    // CAOSCE station sessions.
    // =========================================================

    public decimal Score { get; set; }

    public decimal MaximumScore { get; set; }

    public decimal PercentageScore { get; set; }

    public bool HasPassed { get; set; }

    // =========================================================
    // RESULT PUBLICATION
    //
    // The candidate should only see the official result
    // after it has been published.
    // =========================================================

    public bool IsResultPublished { get; set; }

    public DateTime? ResultPublishedAtUtc { get; set; }

    // =========================================================
    // COMPLETION
    // =========================================================

    public DateTime? CompletedAtUtc { get; set; }

    // =========================================================
    // CAOSCE STATION SESSIONS
    //
    // One allocation contains the candidate's sessions
    // for the CAOSCE stations.
    // =========================================================

    public ICollection<CaosceStationSession>
        StationSessions { get; set; }
        = new List<CaosceStationSession>();
}
using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class CaosceResearchProjectScore : BaseEntity
{
    public Guid CaosceExaminationId { get; set; }
    public CaosceExamination CaosceExamination { get; set; } = null!;

    public Guid CandidateId { get; set; }
    public Candidate Candidate { get; set; } = null!;

    public Guid ExaminerUserId { get; set; }
    public User ExaminerUser { get; set; } = null!;

    public decimal Score { get; set; }

    // Draft or Submitted
    public string Status { get; set; } = "Draft";

    public string? ExaminerComment { get; set; }
    public DateTime? ScoredAtUtc { get; set; }
    public DateTime? SubmittedAtUtc { get; set; }
}

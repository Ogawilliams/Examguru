using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class CaosceStationSession : BaseEntity
{
    public Guid CaosceCandidateAllocationId { get; set; }

    public CaosceCandidateAllocation CaosceCandidateAllocation
    {
        get;
        set;
    } = null!;

    public Guid CaosceStationId { get; set; }

    public CaosceStation CaosceStation { get; set; }
        = null!;

    public DateTime? StartedAtUtc { get; set; }

    public DateTime? CompletedAtUtc { get; set; }

    public string Status { get; set; }
        = "Pending";

    public decimal Score { get; set; }

    public decimal MaximumScore { get; set; }

    public decimal PercentageScore { get; set; }

    public bool HasPassed { get; set; }

    public Guid? ExaminerUserId { get; set; }

    public User? ExaminerUser { get; set; }

    public string? ExaminerComments { get; set; }

    public ICollection<CaosceChecklistScore>
        ChecklistScores { get; set; }
        = new List<CaosceChecklistScore>();

    public ICollection<CaosceQuestionAnswer>
        QuestionAnswers { get; set; }
        = new List<CaosceQuestionAnswer>();
}
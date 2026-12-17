using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class CandidateAnswer : BaseEntity
{
    public Guid ExaminationSessionId { get; set; }

    public ExaminationSession ExaminationSession { get; set; }
        = null!;

    public Guid QuestionId { get; set; }

    public Question Question { get; set; } = null!;

    public Guid? SelectedOptionId { get; set; }

    public QuestionOption? SelectedOption { get; set; }

    public bool IsCorrect { get; set; }

    public decimal AwardedMark { get; set; }

    public DateTime AnsweredAtUtc { get; set; }
}
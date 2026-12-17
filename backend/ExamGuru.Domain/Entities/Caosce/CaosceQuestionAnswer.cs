using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class CaosceQuestionAnswer : BaseEntity
{
    public Guid CaosceStationSessionId { get; set; }

    public CaosceStationSession CaosceStationSession { get; set; }
        = null!;

    public Guid CaosceQuestionId { get; set; }

    public CaosceQuestion CaosceQuestion { get; set; }
        = null!;

    public Guid SelectedOptionId { get; set; }

    public CaosceQuestionOption SelectedOption { get; set; }
        = null!;

    public bool IsCorrect { get; set; }

    public decimal AwardedMark { get; set; }

    public DateTime AnsweredAtUtc { get; set; }
        = DateTime.UtcNow;
}
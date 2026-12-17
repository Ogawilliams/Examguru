using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class QuestionOption : BaseEntity
{
    public Guid QuestionId { get; set; }
    public Question Question { get; set; } = null!;

    public string OptionText { get; set; } = string.Empty;

    public bool IsCorrect { get; set; }

    public int DisplayOrder { get; set; }
}
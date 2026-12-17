using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class Question : BaseEntity
{
    public Guid SubjectId { get; set; }
    public Subject Subject { get; set; } = null!;

    public Guid SubjectTopicId { get; set; }
    public SubjectTopic SubjectTopic { get; set; } = null!;

    public string QuestionText { get; set; } = string.Empty;

    public string QuestionType { get; set; } = "SingleChoice";

    public string DifficultyLevel { get; set; } = "Moderate";

    public decimal MaximumMark { get; set; } = 1;

    public string Status { get; set; } = "Draft";

    public string? Explanation { get; set; }

    public bool IsActive { get; set; } = true;

    public ICollection<QuestionOption> Options { get; set; }
        = new List<QuestionOption>();
}
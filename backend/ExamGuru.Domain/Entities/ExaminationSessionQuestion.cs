using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class ExaminationSessionQuestion : BaseEntity
{
    public Guid ExaminationSessionId { get; set; }

    public ExaminationSession ExaminationSession { get; set; }
        = null!;

    public Guid QuestionId { get; set; }

    public Question Question { get; set; } = null!;

    public int DisplayOrder { get; set; }
}
using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class SubjectTopic : BaseEntity
{
    public Guid SubjectId { get; set; }

    public Subject Subject { get; set; } = null!;

    public string TopicName { get; set; } = string.Empty;

    public string TopicCode { get; set; } = string.Empty;

    public string? Description { get; set; }

    public int DisplayOrder { get; set; }

    public bool IsActive { get; set; } = true;
    public ICollection<Question> Questions { get; set; }
    = new List<Question>();
}
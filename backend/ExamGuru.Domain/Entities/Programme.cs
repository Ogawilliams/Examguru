using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class Programme : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public int? DurationMonths { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
    public ICollection<Subject> Subjects { get; set; } = new List<Subject>();
}

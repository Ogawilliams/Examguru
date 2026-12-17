using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class Subject : BaseEntity
{
    public Guid ProgrammeId { get; set; }
    public Programme Programme { get; set; } = null!;
    public string Name { get; set; } = string.Empty;
    public string Code { get; set; } = string.Empty;
    public decimal PassMarkPercentage { get; set; } = 50;
    public decimal MaximumScore { get; set; } = 100;
    public bool IsActive { get; set; } = true;
    public ICollection<Question> Questions { get; set; }
    = new List<Question>();
}


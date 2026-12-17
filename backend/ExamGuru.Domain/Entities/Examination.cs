using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class Examination : BaseEntity
{
    public Guid ExaminationPeriodId { get; set; }

    public ExaminationPeriod ExaminationPeriod { get; set; } = null!;

    public Guid SubjectId { get; set; }

    public Subject Subject { get; set; } = null!;

    public string Name { get; set; } = string.Empty;

    public string Code { get; set; } = string.Empty;

    public int DurationMinutes { get; set; }

    public int TotalQuestions { get; set; }

    public decimal PassMarkPercentage { get; set; }

    public bool RandomizeQuestions { get; set; } = true;

    public bool RandomizeOptions { get; set; } = true;

    public DateTime? PausedAtUtc { get; set; }

    public string Status { get; set; } = "Draft";
}
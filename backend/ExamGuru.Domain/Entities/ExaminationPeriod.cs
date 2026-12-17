using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class ExaminationPeriod : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public int Year { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public string Status { get; set; } = "Draft";
}

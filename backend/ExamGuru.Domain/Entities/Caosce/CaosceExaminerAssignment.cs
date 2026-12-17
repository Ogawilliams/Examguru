using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class CaosceExaminerAssignment : BaseEntity
{
    public Guid CaosceStationId { get; set; }

    public CaosceStation CaosceStation { get; set; }
        = null!;

    public Guid ExaminerUserId { get; set; }

    public User ExaminerUser { get; set; }
        = null!;

    public bool IsActive { get; set; }
        = true;
}
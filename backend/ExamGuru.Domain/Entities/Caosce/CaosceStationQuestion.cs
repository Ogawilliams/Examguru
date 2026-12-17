using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class CaosceStationQuestion : BaseEntity
{
    public Guid CaosceStationId { get; set; }

    public CaosceStation CaosceStation { get; set; }
        = null!;

    public Guid CaosceQuestionId { get; set; }

    public CaosceQuestion CaosceQuestion { get; set; }
        = null!;

    public int DisplayOrder { get; set; }
}
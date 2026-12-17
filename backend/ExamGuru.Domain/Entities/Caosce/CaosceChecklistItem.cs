using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class CaosceChecklistItem : BaseEntity
{
    public Guid CaosceStationId { get; set; }

    public CaosceStation CaosceStation { get; set; }
        = null!;

    public int DisplayOrder { get; set; }

    public string Criterion { get; set; }
        = string.Empty;

    public string? Description { get; set; }

    public decimal MaximumMark { get; set; }

    // Allows us to identify safety-critical procedure steps.
    public bool IsCritical { get; set; }

    public bool IsActive { get; set; }
        = true;

    public ICollection<CaosceChecklistScore>
        Scores { get; set; }
        = new List<CaosceChecklistScore>();
}
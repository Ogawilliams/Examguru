using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class CaosceChecklistScore : BaseEntity
{
    public Guid CaosceStationSessionId { get; set; }

    public CaosceStationSession CaosceStationSession { get; set; }
        = null!;

    public Guid CaosceChecklistItemId { get; set; }

    public CaosceChecklistItem CaosceChecklistItem { get; set; }
        = null!;

    public decimal AwardedMark { get; set; }

    public bool CriticalItemFailed { get; set; }

    public string? Comment { get; set; }
}
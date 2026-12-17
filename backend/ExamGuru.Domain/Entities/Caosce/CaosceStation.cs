using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class CaosceStation : BaseEntity
{
    public Guid CaosceExaminationId { get; set; }

    public CaosceExamination CaosceExamination { get; set; }
        = null!;

    public int StationNumber { get; set; }

    public string StationCode { get; set; }
        = string.Empty;

    public string Name { get; set; }
        = string.Empty;

    // Question or Procedure
    public string StationType { get; set; }
        = string.Empty;

    public int DurationMinutes { get; set; }

    public decimal MaximumScore { get; set; }

    public string? CandidateInstructions { get; set; }

    public string? ExaminerInstructions { get; set; }

    public bool IsActive { get; set; }
        = true;

    public ICollection<CaosceStationQuestion>
        Questions { get; set; }
        = new List<CaosceStationQuestion>();

    public ICollection<CaosceChecklistItem>
        ChecklistItems { get; set; }
        = new List<CaosceChecklistItem>();

    public ICollection<CaosceExaminerAssignment>
        ExaminerAssignments { get; set; }
        = new List<CaosceExaminerAssignment>();

    public ICollection<CaosceStationSession>
        StationSessions { get; set; }
        = new List<CaosceStationSession>();
}
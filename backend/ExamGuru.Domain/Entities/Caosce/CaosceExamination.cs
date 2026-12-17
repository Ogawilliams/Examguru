using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class CaosceExamination : BaseEntity
{
    public Guid ExaminationPeriodId { get; set; }

    public ExaminationPeriod ExaminationPeriod { get; set; }
        = null!;

    public Guid ProgrammeId { get; set; }

    public Programme Programme { get; set; }
        = null!;

    public string Name { get; set; }
        = string.Empty;

    public string Code { get; set; }
        = string.Empty;

    public decimal PassMarkPercentage { get; set; }
        = 50;

    // Research Project is part of CAOSCE, but not one of the six stations.
    public decimal ResearchProjectMaximumScore { get; set; } = 100;

    public Guid? ResearchProjectExaminerUserId { get; set; }
    public User? ResearchProjectExaminerUser { get; set; }

    public DateOnly? ExaminationDate { get; set; }

    public string? Venue { get; set; }

    public string? Instructions { get; set; }

    public DateTime? PausedAtUtc { get; set; }

    public string Status { get; set; }
        = "Draft";

    public ICollection<CaosceStation> Stations { get; set; }
        = new List<CaosceStation>();

    public ICollection<CaosceCandidateAllocation>
        CandidateAllocations { get; set; }
        = new List<CaosceCandidateAllocation>();

    public ICollection<CaosceResearchProjectScore>
        ResearchProjectScores { get; set; }
        = new List<CaosceResearchProjectScore>();
}
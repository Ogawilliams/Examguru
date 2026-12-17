using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class CaosceQuestion : BaseEntity
{
    public Guid ProgrammeId { get; set; }

    public Programme Programme { get; set; }
        = null!;

    public string QuestionText { get; set; }
        = string.Empty;

    public string QuestionType { get; set; }
        = "SingleChoice";

    public string DifficultyLevel { get; set; }
        = "Moderate";

    public decimal MaximumMark { get; set; }
        = 1;

    public string Status { get; set; }
        = "Draft";

    public string? Explanation { get; set; }

    public bool IsActive { get; set; }
        = true;

    public ICollection<CaosceQuestionOption>
        Options { get; set; }
        = new List<CaosceQuestionOption>();

    public ICollection<CaosceStationQuestion>
        StationQuestions { get; set; }
        = new List<CaosceStationQuestion>();

    public ICollection<CaosceQuestionAnswer>
        Answers { get; set; }
        = new List<CaosceQuestionAnswer>();
}
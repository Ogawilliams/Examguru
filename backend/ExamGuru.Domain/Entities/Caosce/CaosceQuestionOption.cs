using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class CaosceQuestionOption : BaseEntity
{
    public Guid CaosceQuestionId { get; set; }

    public CaosceQuestion CaosceQuestion { get; set; }
        = null!;

    public string OptionText { get; set; }
        = string.Empty;

    public bool IsCorrect { get; set; }

    public int DisplayOrder { get; set; }

    public ICollection<CaosceQuestionAnswer>
        SelectedAnswers { get; set; }
        = new List<CaosceQuestionAnswer>();
}
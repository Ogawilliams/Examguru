using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class ExaminationCandidate : BaseEntity
{
    public Guid ExaminationId { get; set; }

    public Examination Examination { get; set; }
        = null!;

    public Guid CandidateId { get; set; }

    public Candidate Candidate { get; set; }
        = null!;

    public string Status { get; set; }
        = "Pending";

    public ExaminationSession? Session { get; set; }
}
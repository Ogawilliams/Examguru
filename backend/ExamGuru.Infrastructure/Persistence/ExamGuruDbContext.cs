using ExamGuru.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace ExamGuru.Infrastructure.Persistence;

public sealed class ExamGuruDbContext(
    DbContextOptions<ExamGuruDbContext> options)
    : DbContext(options)
{
    // =========================================================
    // USERS / SECURITY
    // =========================================================

    public DbSet<User> Users => Set<User>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<UserRole> UserRoles => Set<UserRole>();

    // =========================================================
    // ACADEMIC STRUCTURE
    // =========================================================

    public DbSet<Institution> Institutions =>
        Set<Institution>();

    public DbSet<Programme> Programmes =>
        Set<Programme>();

    public DbSet<Subject> Subjects =>
        Set<Subject>();

    public DbSet<SubjectTopic> SubjectTopics =>
        Set<SubjectTopic>();

    // =========================================================
    // QUESTION BANK
    // =========================================================

    public DbSet<Question> Questions =>
        Set<Question>();

    public DbSet<QuestionOption> QuestionOptions =>
        Set<QuestionOption>();

    // =========================================================
    // EXAMINATION PERIOD
    // =========================================================

    public DbSet<ExaminationPeriod> ExaminationPeriods =>
        Set<ExaminationPeriod>();

    // =========================================================
    // CBT EXAMINATIONS
    // =========================================================

    public DbSet<Examination> Examinations =>
        Set<Examination>();

    public DbSet<ExaminationCandidate> ExaminationCandidates =>
        Set<ExaminationCandidate>();

    public DbSet<ExaminationSession> ExaminationSessions =>
        Set<ExaminationSession>();

    public DbSet<ExaminationSessionQuestion>
        ExaminationSessionQuestions =>
        Set<ExaminationSessionQuestion>();

    public DbSet<CandidateAnswer> CandidateAnswers =>
        Set<CandidateAnswer>();

    // =========================================================
    // CANDIDATES
    // =========================================================

    public DbSet<Candidate> Candidates =>
        Set<Candidate>();

    public DbSet<CandidatePhoto> CandidatePhotos =>
        Set<CandidatePhoto>();

    // =========================================================
    // CAOSCE
    // =========================================================

    public DbSet<CaosceExamination> CaosceExaminations =>
        Set<CaosceExamination>();

    public DbSet<CaosceStation> CaosceStations =>
        Set<CaosceStation>();

    // ---------------------------------------------------------
    // CAOSCE QUESTION BANK (SEPARATE FROM CBT)
    // ---------------------------------------------------------

    public DbSet<CaosceQuestion> CaosceQuestions =>
        Set<CaosceQuestion>();

    public DbSet<CaosceQuestionOption> CaosceQuestionOptions =>
        Set<CaosceQuestionOption>();

    public DbSet<CaosceStationQuestion> CaosceStationQuestions =>
        Set<CaosceStationQuestion>();

    public DbSet<CaosceChecklistItem> CaosceChecklistItems =>
        Set<CaosceChecklistItem>();

    public DbSet<CaosceCandidateAllocation>
        CaosceCandidateAllocations =>
        Set<CaosceCandidateAllocation>();

    public DbSet<CaosceExaminerAssignment>
        CaosceExaminerAssignments =>
        Set<CaosceExaminerAssignment>();

    public DbSet<CaosceStationSession>
        CaosceStationSessions =>
        Set<CaosceStationSession>();

    public DbSet<CaosceChecklistScore>
        CaosceChecklistScores =>
        Set<CaosceChecklistScore>();

    public DbSet<CaosceQuestionAnswer>
        CaosceQuestionAnswers =>
        Set<CaosceQuestionAnswer>();

    public DbSet<CaosceResearchProjectScore>
        CaosceResearchProjectScores =>
        Set<CaosceResearchProjectScore>();

    // =========================================================
    // AUDIT
    // =========================================================

    public DbSet<AuditLog> AuditLogs =>
        Set<AuditLog>();

    // =========================================================
    // MODEL CONFIGURATION
    // =========================================================

    protected override void OnModelCreating(
        ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(
            typeof(ExamGuruDbContext).Assembly);

        // -----------------------------------------------------
        // CAOSCE EXAMINATION CODE
        // -----------------------------------------------------

        modelBuilder.Entity<CaosceExamination>()
            .HasIndex(x => x.Code)
            .IsUnique();

        // -----------------------------------------------------
        // STATION NUMBER
        // -----------------------------------------------------

        modelBuilder.Entity<CaosceStation>()
            .HasIndex(x => new
            {
                x.CaosceExaminationId,
                x.StationNumber
            })
            .IsUnique();

        // -----------------------------------------------------
        // STATION CODE
        // -----------------------------------------------------

        modelBuilder.Entity<CaosceStation>()
            .HasIndex(x => new
            {
                x.CaosceExaminationId,
                x.StationCode
            })
            .IsUnique();

        // -----------------------------------------------------
        // STATION QUESTION
        // -----------------------------------------------------

        modelBuilder.Entity<CaosceStationQuestion>()
            .HasIndex(x => new
            {
                x.CaosceStationId,
                x.CaosceQuestionId
            })
            .IsUnique();

        // -----------------------------------------------------
        // CANDIDATE ALLOCATION
        // -----------------------------------------------------

        modelBuilder.Entity<CaosceCandidateAllocation>()
            .HasIndex(x => new
            {
                x.CaosceExaminationId,
                x.CandidateId
            })
            .IsUnique();

        // -----------------------------------------------------
        // STATION SESSION
        // -----------------------------------------------------

        modelBuilder.Entity<CaosceStationSession>()
            .HasIndex(x => new
            {
                x.CaosceCandidateAllocationId,
                x.CaosceStationId
            })
            .IsUnique();

        // -----------------------------------------------------
        // CHECKLIST SCORE
        // -----------------------------------------------------

        modelBuilder.Entity<CaosceChecklistScore>()
            .HasIndex(x => new
            {
                x.CaosceStationSessionId,
                x.CaosceChecklistItemId
            })
            .IsUnique();

        // -----------------------------------------------------
        // QUESTION ANSWER
        // -----------------------------------------------------

        modelBuilder.Entity<CaosceQuestionAnswer>()
            .HasIndex(x => new
            {
                x.CaosceStationSessionId,
                x.CaosceQuestionId
            })
            .IsUnique();

        // -----------------------------------------------------
        // RESEARCH PROJECT
        // -----------------------------------------------------

        modelBuilder.Entity<CaosceResearchProjectScore>()
            .HasIndex(x => new { x.CaosceExaminationId, x.CandidateId })
            .IsUnique();

        modelBuilder.Entity<CaosceResearchProjectScore>()
            .HasOne(x => x.CaosceExamination)
            .WithMany(x => x.ResearchProjectScores)
            .HasForeignKey(x => x.CaosceExaminationId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<CaosceResearchProjectScore>()
            .HasOne(x => x.Candidate)
            .WithMany()
            .HasForeignKey(x => x.CandidateId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<CaosceResearchProjectScore>()
            .HasOne(x => x.ExaminerUser)
            .WithMany()
            .HasForeignKey(x => x.ExaminerUserId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<CaosceExamination>()
            .HasOne(x => x.ResearchProjectExaminerUser)
            .WithMany()
            .HasForeignKey(x => x.ResearchProjectExaminerUserId)
            .OnDelete(DeleteBehavior.Restrict);

        // -----------------------------------------------------
        // EXAMINER ASSIGNMENT
        // -----------------------------------------------------

        modelBuilder.Entity<CaosceExaminerAssignment>()
            .HasIndex(x => new
            {
                x.CaosceStationId,
                x.ExaminerUserId
            })
            .IsUnique();

        base.OnModelCreating(modelBuilder);
    }
}
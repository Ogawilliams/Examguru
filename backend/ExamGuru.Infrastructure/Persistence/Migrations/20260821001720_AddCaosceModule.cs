using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ExamGuru.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCaosceModule : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "CaosceExaminations",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ExaminationPeriodId = table.Column<Guid>(type: "uuid", nullable: false),
                    ProgrammeId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "text", nullable: false),
                    Code = table.Column<string>(type: "text", nullable: false),
                    PassMarkPercentage = table.Column<decimal>(type: "numeric", nullable: false),
                    ExaminationDate = table.Column<DateOnly>(type: "date", nullable: true),
                    Venue = table.Column<string>(type: "text", nullable: true),
                    Instructions = table.Column<string>(type: "text", nullable: true),
                    Status = table.Column<string>(type: "text", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CaosceExaminations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CaosceExaminations_ExaminationPeriods_ExaminationPeriodId",
                        column: x => x.ExaminationPeriodId,
                        principalTable: "ExaminationPeriods",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CaosceExaminations_programmes_ProgrammeId",
                        column: x => x.ProgrammeId,
                        principalTable: "programmes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CaosceCandidateAllocations",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CaosceExaminationId = table.Column<Guid>(type: "uuid", nullable: false),
                    CandidateId = table.Column<Guid>(type: "uuid", nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false),
                    Score = table.Column<decimal>(type: "numeric", nullable: false),
                    MaximumScore = table.Column<decimal>(type: "numeric", nullable: false),
                    PercentageScore = table.Column<decimal>(type: "numeric", nullable: false),
                    HasPassed = table.Column<bool>(type: "boolean", nullable: false),
                    IsResultPublished = table.Column<bool>(type: "boolean", nullable: false),
                    ResultPublishedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CompletedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CaosceCandidateAllocations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CaosceCandidateAllocations_CaosceExaminations_CaosceExamina~",
                        column: x => x.CaosceExaminationId,
                        principalTable: "CaosceExaminations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CaosceCandidateAllocations_candidates_CandidateId",
                        column: x => x.CandidateId,
                        principalTable: "candidates",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CaosceStations",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CaosceExaminationId = table.Column<Guid>(type: "uuid", nullable: false),
                    StationNumber = table.Column<int>(type: "integer", nullable: false),
                    StationCode = table.Column<string>(type: "text", nullable: false),
                    Name = table.Column<string>(type: "text", nullable: false),
                    StationType = table.Column<string>(type: "text", nullable: false),
                    DurationMinutes = table.Column<int>(type: "integer", nullable: false),
                    MaximumScore = table.Column<decimal>(type: "numeric", nullable: false),
                    CandidateInstructions = table.Column<string>(type: "text", nullable: true),
                    ExaminerInstructions = table.Column<string>(type: "text", nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CaosceStations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CaosceStations_CaosceExaminations_CaosceExaminationId",
                        column: x => x.CaosceExaminationId,
                        principalTable: "CaosceExaminations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CaosceChecklistItems",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CaosceStationId = table.Column<Guid>(type: "uuid", nullable: false),
                    DisplayOrder = table.Column<int>(type: "integer", nullable: false),
                    Criterion = table.Column<string>(type: "text", nullable: false),
                    Description = table.Column<string>(type: "text", nullable: true),
                    MaximumMark = table.Column<decimal>(type: "numeric", nullable: false),
                    IsCritical = table.Column<bool>(type: "boolean", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CaosceChecklistItems", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CaosceChecklistItems_CaosceStations_CaosceStationId",
                        column: x => x.CaosceStationId,
                        principalTable: "CaosceStations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CaosceExaminerAssignments",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CaosceStationId = table.Column<Guid>(type: "uuid", nullable: false),
                    ExaminerUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CaosceExaminerAssignments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CaosceExaminerAssignments_CaosceStations_CaosceStationId",
                        column: x => x.CaosceStationId,
                        principalTable: "CaosceStations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CaosceExaminerAssignments_users_ExaminerUserId",
                        column: x => x.ExaminerUserId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CaosceStationQuestions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CaosceStationId = table.Column<Guid>(type: "uuid", nullable: false),
                    QuestionId = table.Column<Guid>(type: "uuid", nullable: false),
                    DisplayOrder = table.Column<int>(type: "integer", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CaosceStationQuestions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CaosceStationQuestions_CaosceStations_CaosceStationId",
                        column: x => x.CaosceStationId,
                        principalTable: "CaosceStations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CaosceStationQuestions_Questions_QuestionId",
                        column: x => x.QuestionId,
                        principalTable: "Questions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CaosceStationSessions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CaosceCandidateAllocationId = table.Column<Guid>(type: "uuid", nullable: false),
                    CaosceStationId = table.Column<Guid>(type: "uuid", nullable: false),
                    StartedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CompletedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Status = table.Column<string>(type: "text", nullable: false),
                    Score = table.Column<decimal>(type: "numeric", nullable: false),
                    MaximumScore = table.Column<decimal>(type: "numeric", nullable: false),
                    PercentageScore = table.Column<decimal>(type: "numeric", nullable: false),
                    HasPassed = table.Column<bool>(type: "boolean", nullable: false),
                    ExaminerUserId = table.Column<Guid>(type: "uuid", nullable: true),
                    ExaminerComments = table.Column<string>(type: "text", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CaosceStationSessions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CaosceStationSessions_CaosceCandidateAllocations_CaosceCand~",
                        column: x => x.CaosceCandidateAllocationId,
                        principalTable: "CaosceCandidateAllocations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CaosceStationSessions_CaosceStations_CaosceStationId",
                        column: x => x.CaosceStationId,
                        principalTable: "CaosceStations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CaosceStationSessions_users_ExaminerUserId",
                        column: x => x.ExaminerUserId,
                        principalTable: "users",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "CaosceChecklistScores",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CaosceStationSessionId = table.Column<Guid>(type: "uuid", nullable: false),
                    CaosceChecklistItemId = table.Column<Guid>(type: "uuid", nullable: false),
                    AwardedMark = table.Column<decimal>(type: "numeric", nullable: false),
                    CriticalItemFailed = table.Column<bool>(type: "boolean", nullable: false),
                    Comment = table.Column<string>(type: "text", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CaosceChecklistScores", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CaosceChecklistScores_CaosceChecklistItems_CaosceChecklistI~",
                        column: x => x.CaosceChecklistItemId,
                        principalTable: "CaosceChecklistItems",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CaosceChecklistScores_CaosceStationSessions_CaosceStationSe~",
                        column: x => x.CaosceStationSessionId,
                        principalTable: "CaosceStationSessions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CaosceQuestionAnswers",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CaosceStationSessionId = table.Column<Guid>(type: "uuid", nullable: false),
                    QuestionId = table.Column<Guid>(type: "uuid", nullable: false),
                    SelectedOptionId = table.Column<Guid>(type: "uuid", nullable: false),
                    IsCorrect = table.Column<bool>(type: "boolean", nullable: false),
                    AwardedMark = table.Column<decimal>(type: "numeric", nullable: false),
                    AnsweredAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CaosceQuestionAnswers", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CaosceQuestionAnswers_CaosceStationSessions_CaosceStationSe~",
                        column: x => x.CaosceStationSessionId,
                        principalTable: "CaosceStationSessions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CaosceQuestionAnswers_QuestionOptions_SelectedOptionId",
                        column: x => x.SelectedOptionId,
                        principalTable: "QuestionOptions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CaosceQuestionAnswers_Questions_QuestionId",
                        column: x => x.QuestionId,
                        principalTable: "Questions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_CaosceCandidateAllocations_CandidateId",
                table: "CaosceCandidateAllocations",
                column: "CandidateId");

            migrationBuilder.CreateIndex(
                name: "IX_CaosceCandidateAllocations_CaosceExaminationId_CandidateId",
                table: "CaosceCandidateAllocations",
                columns: new[] { "CaosceExaminationId", "CandidateId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CaosceChecklistItems_CaosceStationId",
                table: "CaosceChecklistItems",
                column: "CaosceStationId");

            migrationBuilder.CreateIndex(
                name: "IX_CaosceChecklistScores_CaosceChecklistItemId",
                table: "CaosceChecklistScores",
                column: "CaosceChecklistItemId");

            migrationBuilder.CreateIndex(
                name: "IX_CaosceChecklistScores_CaosceStationSessionId_CaosceChecklis~",
                table: "CaosceChecklistScores",
                columns: new[] { "CaosceStationSessionId", "CaosceChecklistItemId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CaosceExaminations_Code",
                table: "CaosceExaminations",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CaosceExaminations_ExaminationPeriodId",
                table: "CaosceExaminations",
                column: "ExaminationPeriodId");

            migrationBuilder.CreateIndex(
                name: "IX_CaosceExaminations_ProgrammeId",
                table: "CaosceExaminations",
                column: "ProgrammeId");

            migrationBuilder.CreateIndex(
                name: "IX_CaosceExaminerAssignments_CaosceStationId_ExaminerUserId",
                table: "CaosceExaminerAssignments",
                columns: new[] { "CaosceStationId", "ExaminerUserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CaosceExaminerAssignments_ExaminerUserId",
                table: "CaosceExaminerAssignments",
                column: "ExaminerUserId");

            migrationBuilder.CreateIndex(
                name: "IX_CaosceQuestionAnswers_CaosceStationSessionId_QuestionId",
                table: "CaosceQuestionAnswers",
                columns: new[] { "CaosceStationSessionId", "QuestionId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CaosceQuestionAnswers_QuestionId",
                table: "CaosceQuestionAnswers",
                column: "QuestionId");

            migrationBuilder.CreateIndex(
                name: "IX_CaosceQuestionAnswers_SelectedOptionId",
                table: "CaosceQuestionAnswers",
                column: "SelectedOptionId");

            migrationBuilder.CreateIndex(
                name: "IX_CaosceStationQuestions_CaosceStationId_QuestionId",
                table: "CaosceStationQuestions",
                columns: new[] { "CaosceStationId", "QuestionId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CaosceStationQuestions_QuestionId",
                table: "CaosceStationQuestions",
                column: "QuestionId");

            migrationBuilder.CreateIndex(
                name: "IX_CaosceStations_CaosceExaminationId_StationCode",
                table: "CaosceStations",
                columns: new[] { "CaosceExaminationId", "StationCode" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CaosceStations_CaosceExaminationId_StationNumber",
                table: "CaosceStations",
                columns: new[] { "CaosceExaminationId", "StationNumber" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CaosceStationSessions_CaosceCandidateAllocationId_CaosceSta~",
                table: "CaosceStationSessions",
                columns: new[] { "CaosceCandidateAllocationId", "CaosceStationId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CaosceStationSessions_CaosceStationId",
                table: "CaosceStationSessions",
                column: "CaosceStationId");

            migrationBuilder.CreateIndex(
                name: "IX_CaosceStationSessions_ExaminerUserId",
                table: "CaosceStationSessions",
                column: "ExaminerUserId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CaosceChecklistScores");

            migrationBuilder.DropTable(
                name: "CaosceExaminerAssignments");

            migrationBuilder.DropTable(
                name: "CaosceQuestionAnswers");

            migrationBuilder.DropTable(
                name: "CaosceStationQuestions");

            migrationBuilder.DropTable(
                name: "CaosceChecklistItems");

            migrationBuilder.DropTable(
                name: "CaosceStationSessions");

            migrationBuilder.DropTable(
                name: "CaosceCandidateAllocations");

            migrationBuilder.DropTable(
                name: "CaosceStations");

            migrationBuilder.DropTable(
                name: "CaosceExaminations");
        }
    }
}

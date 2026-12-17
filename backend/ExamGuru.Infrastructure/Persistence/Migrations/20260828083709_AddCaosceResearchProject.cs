using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ExamGuru.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCaosceResearchProject : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_CaosceQuestionAnswers_QuestionOptions_SelectedOptionId",
                table: "CaosceQuestionAnswers");

            migrationBuilder.DropForeignKey(
                name: "FK_CaosceQuestionAnswers_Questions_QuestionId",
                table: "CaosceQuestionAnswers");

            migrationBuilder.DropForeignKey(
                name: "FK_CaosceStationQuestions_Questions_QuestionId",
                table: "CaosceStationQuestions");

            migrationBuilder.RenameColumn(
                name: "QuestionId",
                table: "CaosceStationQuestions",
                newName: "CaosceQuestionId");

            migrationBuilder.RenameIndex(
                name: "IX_CaosceStationQuestions_QuestionId",
                table: "CaosceStationQuestions",
                newName: "IX_CaosceStationQuestions_CaosceQuestionId");

            migrationBuilder.RenameIndex(
                name: "IX_CaosceStationQuestions_CaosceStationId_QuestionId",
                table: "CaosceStationQuestions",
                newName: "IX_CaosceStationQuestions_CaosceStationId_CaosceQuestionId");

            migrationBuilder.RenameColumn(
                name: "QuestionId",
                table: "CaosceQuestionAnswers",
                newName: "CaosceQuestionId");

            migrationBuilder.RenameIndex(
                name: "IX_CaosceQuestionAnswers_QuestionId",
                table: "CaosceQuestionAnswers",
                newName: "IX_CaosceQuestionAnswers_CaosceQuestionId");

            migrationBuilder.RenameIndex(
                name: "IX_CaosceQuestionAnswers_CaosceStationSessionId_QuestionId",
                table: "CaosceQuestionAnswers",
                newName: "IX_CaosceQuestionAnswers_CaosceStationSessionId_CaosceQuestion~");

            migrationBuilder.AddColumn<Guid>(
                name: "ResearchProjectExaminerUserId",
                table: "CaosceExaminations",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "ResearchProjectMaximumScore",
                table: "CaosceExaminations",
                type: "numeric",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.CreateTable(
                name: "CaosceQuestions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ProgrammeId = table.Column<Guid>(type: "uuid", nullable: false),
                    QuestionText = table.Column<string>(type: "text", nullable: false),
                    QuestionType = table.Column<string>(type: "text", nullable: false),
                    DifficultyLevel = table.Column<string>(type: "text", nullable: false),
                    MaximumMark = table.Column<decimal>(type: "numeric", nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false),
                    Explanation = table.Column<string>(type: "text", nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CaosceQuestions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CaosceQuestions_programmes_ProgrammeId",
                        column: x => x.ProgrammeId,
                        principalTable: "programmes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CaosceResearchProjectScores",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CaosceExaminationId = table.Column<Guid>(type: "uuid", nullable: false),
                    CandidateId = table.Column<Guid>(type: "uuid", nullable: false),
                    ExaminerUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Score = table.Column<decimal>(type: "numeric", nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false),
                    ExaminerComment = table.Column<string>(type: "text", nullable: true),
                    ScoredAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    SubmittedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CaosceResearchProjectScores", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CaosceResearchProjectScores_CaosceExaminations_CaosceExamin~",
                        column: x => x.CaosceExaminationId,
                        principalTable: "CaosceExaminations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_CaosceResearchProjectScores_candidates_CandidateId",
                        column: x => x.CandidateId,
                        principalTable: "candidates",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_CaosceResearchProjectScores_users_ExaminerUserId",
                        column: x => x.ExaminerUserId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "CaosceQuestionOptions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CaosceQuestionId = table.Column<Guid>(type: "uuid", nullable: false),
                    OptionText = table.Column<string>(type: "text", nullable: false),
                    IsCorrect = table.Column<bool>(type: "boolean", nullable: false),
                    DisplayOrder = table.Column<int>(type: "integer", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CaosceQuestionOptions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CaosceQuestionOptions_CaosceQuestions_CaosceQuestionId",
                        column: x => x.CaosceQuestionId,
                        principalTable: "CaosceQuestions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_CaosceExaminations_ResearchProjectExaminerUserId",
                table: "CaosceExaminations",
                column: "ResearchProjectExaminerUserId");

            migrationBuilder.CreateIndex(
                name: "IX_CaosceQuestionOptions_CaosceQuestionId",
                table: "CaosceQuestionOptions",
                column: "CaosceQuestionId");

            migrationBuilder.CreateIndex(
                name: "IX_CaosceQuestions_ProgrammeId",
                table: "CaosceQuestions",
                column: "ProgrammeId");

            migrationBuilder.CreateIndex(
                name: "IX_CaosceResearchProjectScores_CandidateId",
                table: "CaosceResearchProjectScores",
                column: "CandidateId");

            migrationBuilder.CreateIndex(
                name: "IX_CaosceResearchProjectScores_CaosceExaminationId_CandidateId",
                table: "CaosceResearchProjectScores",
                columns: new[] { "CaosceExaminationId", "CandidateId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CaosceResearchProjectScores_ExaminerUserId",
                table: "CaosceResearchProjectScores",
                column: "ExaminerUserId");

            migrationBuilder.AddForeignKey(
                name: "FK_CaosceExaminations_users_ResearchProjectExaminerUserId",
                table: "CaosceExaminations",
                column: "ResearchProjectExaminerUserId",
                principalTable: "users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_CaosceQuestionAnswers_CaosceQuestionOptions_SelectedOptionId",
                table: "CaosceQuestionAnswers",
                column: "SelectedOptionId",
                principalTable: "CaosceQuestionOptions",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_CaosceQuestionAnswers_CaosceQuestions_CaosceQuestionId",
                table: "CaosceQuestionAnswers",
                column: "CaosceQuestionId",
                principalTable: "CaosceQuestions",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_CaosceStationQuestions_CaosceQuestions_CaosceQuestionId",
                table: "CaosceStationQuestions",
                column: "CaosceQuestionId",
                principalTable: "CaosceQuestions",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_CaosceExaminations_users_ResearchProjectExaminerUserId",
                table: "CaosceExaminations");

            migrationBuilder.DropForeignKey(
                name: "FK_CaosceQuestionAnswers_CaosceQuestionOptions_SelectedOptionId",
                table: "CaosceQuestionAnswers");

            migrationBuilder.DropForeignKey(
                name: "FK_CaosceQuestionAnswers_CaosceQuestions_CaosceQuestionId",
                table: "CaosceQuestionAnswers");

            migrationBuilder.DropForeignKey(
                name: "FK_CaosceStationQuestions_CaosceQuestions_CaosceQuestionId",
                table: "CaosceStationQuestions");

            migrationBuilder.DropTable(
                name: "CaosceQuestionOptions");

            migrationBuilder.DropTable(
                name: "CaosceResearchProjectScores");

            migrationBuilder.DropTable(
                name: "CaosceQuestions");

            migrationBuilder.DropIndex(
                name: "IX_CaosceExaminations_ResearchProjectExaminerUserId",
                table: "CaosceExaminations");

            migrationBuilder.DropColumn(
                name: "ResearchProjectExaminerUserId",
                table: "CaosceExaminations");

            migrationBuilder.DropColumn(
                name: "ResearchProjectMaximumScore",
                table: "CaosceExaminations");

            migrationBuilder.RenameColumn(
                name: "CaosceQuestionId",
                table: "CaosceStationQuestions",
                newName: "QuestionId");

            migrationBuilder.RenameIndex(
                name: "IX_CaosceStationQuestions_CaosceStationId_CaosceQuestionId",
                table: "CaosceStationQuestions",
                newName: "IX_CaosceStationQuestions_CaosceStationId_QuestionId");

            migrationBuilder.RenameIndex(
                name: "IX_CaosceStationQuestions_CaosceQuestionId",
                table: "CaosceStationQuestions",
                newName: "IX_CaosceStationQuestions_QuestionId");

            migrationBuilder.RenameColumn(
                name: "CaosceQuestionId",
                table: "CaosceQuestionAnswers",
                newName: "QuestionId");

            migrationBuilder.RenameIndex(
                name: "IX_CaosceQuestionAnswers_CaosceStationSessionId_CaosceQuestion~",
                table: "CaosceQuestionAnswers",
                newName: "IX_CaosceQuestionAnswers_CaosceStationSessionId_QuestionId");

            migrationBuilder.RenameIndex(
                name: "IX_CaosceQuestionAnswers_CaosceQuestionId",
                table: "CaosceQuestionAnswers",
                newName: "IX_CaosceQuestionAnswers_QuestionId");

            migrationBuilder.AddForeignKey(
                name: "FK_CaosceQuestionAnswers_QuestionOptions_SelectedOptionId",
                table: "CaosceQuestionAnswers",
                column: "SelectedOptionId",
                principalTable: "QuestionOptions",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_CaosceQuestionAnswers_Questions_QuestionId",
                table: "CaosceQuestionAnswers",
                column: "QuestionId",
                principalTable: "Questions",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_CaosceStationQuestions_Questions_QuestionId",
                table: "CaosceStationQuestions",
                column: "QuestionId",
                principalTable: "Questions",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}

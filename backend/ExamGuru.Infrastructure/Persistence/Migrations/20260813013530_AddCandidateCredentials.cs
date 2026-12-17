using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ExamGuru.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCandidateCredentials : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "MustChangePassword",
                table: "candidates",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "PasswordHash",
                table: "candidates",
                type: "text",
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "MustChangePassword",
                table: "candidates");

            migrationBuilder.DropColumn(
                name: "PasswordHash",
                table: "candidates");
        }
    }
}

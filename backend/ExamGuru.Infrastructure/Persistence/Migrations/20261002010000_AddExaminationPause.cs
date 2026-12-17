using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace ExamGuru.Infrastructure.Persistence.Migrations;

[DbContext(typeof(ExamGuruDbContext))]
[Migration("20261002010000_AddExaminationPause")]
public class AddExaminationPause : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<DateTime>("PausedAtUtc", "Examinations", type: "timestamp with time zone", nullable: true);
        migrationBuilder.AddColumn<DateTime>("PausedAtUtc", "CaosceExaminations", type: "timestamp with time zone", nullable: true);
    }
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn("PausedAtUtc", "Examinations");
        migrationBuilder.DropColumn("PausedAtUtc", "CaosceExaminations");
    }
}

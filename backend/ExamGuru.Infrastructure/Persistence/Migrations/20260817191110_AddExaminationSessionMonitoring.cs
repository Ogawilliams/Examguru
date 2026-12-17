using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ExamGuru.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddExaminationSessionMonitoring : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ClientIpAddress",
                table: "ExaminationSessions",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ClientUserAgent",
                table: "ExaminationSessions",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "LastActivityAtUtc",
                table: "ExaminationSessions",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "LastResetAtUtc",
                table: "ExaminationSessions",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LastResetBy",
                table: "ExaminationSessions",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LastResetReason",
                table: "ExaminationSessions",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ResetCount",
                table: "ExaminationSessions",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "WorkstationIdentifier",
                table: "ExaminationSessions",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ClientIpAddress",
                table: "ExaminationSessions");

            migrationBuilder.DropColumn(
                name: "ClientUserAgent",
                table: "ExaminationSessions");

            migrationBuilder.DropColumn(
                name: "LastActivityAtUtc",
                table: "ExaminationSessions");

            migrationBuilder.DropColumn(
                name: "LastResetAtUtc",
                table: "ExaminationSessions");

            migrationBuilder.DropColumn(
                name: "LastResetBy",
                table: "ExaminationSessions");

            migrationBuilder.DropColumn(
                name: "LastResetReason",
                table: "ExaminationSessions");

            migrationBuilder.DropColumn(
                name: "ResetCount",
                table: "ExaminationSessions");

            migrationBuilder.DropColumn(
                name: "WorkstationIdentifier",
                table: "ExaminationSessions");
        }
    }
}

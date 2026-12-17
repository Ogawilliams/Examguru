using Microsoft.OpenApi.Models;
using System.IO.Compression;
using System.Text;
using ExamGuru.Domain.Entities;
using ExamGuru.Infrastructure.Persistence;
using ExamGuru.Infrastructure.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using QuestPDF.Infrastructure;

QuestPDF.Settings.License = LicenseType.Community;

var builder = WebApplication.CreateBuilder(args);

var connectionString =
    builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException(
        "The PostgreSQL connection string 'DefaultConnection' was not found.");

// Fail-closed environment/database separation. LoadTest is only allowed to use
// an obviously disposable database, and normal ExamGuru environments refuse
// to start against a demo/load-test database. This prevents a configuration
// mistake from mixing official and synthetic examination data.
var configuredDatabaseName = new System.Data.Common.DbConnectionStringBuilder
{
    ConnectionString = connectionString
};

var databaseName =
    (configuredDatabaseName.ContainsKey("Database")
        ? configuredDatabaseName["Database"]?.ToString()
        : configuredDatabaseName.ContainsKey("Initial Catalog")
            ? configuredDatabaseName["Initial Catalog"]?.ToString()
            : null)
    ?? string.Empty;

var isDisposableDatabase =
    databaseName.Contains("loadtest", StringComparison.OrdinalIgnoreCase) ||
    databaseName.Contains("demo", StringComparison.OrdinalIgnoreCase);

var demoModeEnabled = builder.Configuration.GetValue<bool>("DemoMode:Enabled");
var isLoadTestEnvironment = builder.Environment.IsEnvironment("LoadTest");

if (isLoadTestEnvironment && (!demoModeEnabled || !isDisposableDatabase))
{
    throw new InvalidOperationException(
        "SAFETY STOP: LoadTest environment requires DemoMode:Enabled=true and a database name containing 'loadtest' or 'demo'.");
}

if (!isLoadTestEnvironment && (demoModeEnabled || isDisposableDatabase))
{
    throw new InvalidOperationException(
        "SAFETY STOP: Official/normal ExamGuru environments cannot run with DemoMode enabled or against a database whose name contains 'loadtest' or 'demo'.");
}

// DbContext pooling reduces allocations under concurrent candidate traffic.
// This is an EF DbContext pool, not the PostgreSQL connection pool.
var dbContextPoolSize = Math.Clamp(
    builder.Configuration.GetValue<int?>("Performance:DbContextPoolSize") ?? 256,
    32,
    1024);

var commandTimeoutSeconds = Math.Clamp(
    builder.Configuration.GetValue<int?>("Performance:DatabaseCommandTimeoutSeconds") ?? 30,
    5,
    120);

builder.Services.AddDbContextPool<ExamGuruDbContext>(
    options => options.UseNpgsql(
        connectionString,
        npgsql =>
        {
            npgsql.CommandTimeout(commandTimeoutSeconds);
            npgsql.EnableRetryOnFailure(
                maxRetryCount: 2,
                maxRetryDelay: TimeSpan.FromSeconds(2),
                errorCodesToAdd: null);
        }),
    poolSize: dbContextPoolSize);

var jwtIssuer = builder.Configuration["Jwt:Issuer"]
    ?? throw new InvalidOperationException(
        "Jwt:Issuer was not configured.");

var jwtAudience = builder.Configuration["Jwt:Audience"]
    ?? throw new InvalidOperationException(
        "Jwt:Audience was not configured.");

var jwtSigningKey = builder.Configuration["Jwt:SigningKey"]
    ?? throw new InvalidOperationException(
        "Jwt:SigningKey was not configured.");

if (builder.Environment.IsProduction() &&
    jwtSigningKey.Contains("Development-Key", StringComparison.OrdinalIgnoreCase))
{
    throw new InvalidOperationException(
        "SAFETY STOP: Production requires a private JWT signing key supplied through configuration/environment variables; the development key is not allowed.");
}

builder.Services
    .AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme =
            JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme =
            JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters =
            new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidIssuer = jwtIssuer,
                ValidateAudience = true,
                ValidAudience = jwtAudience,
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(
                    Encoding.UTF8.GetBytes(jwtSigningKey)),
                ValidateLifetime = true,
                ClockSkew = TimeSpan.FromMinutes(1)
            };
    });

builder.Services.AddAuthorization();

builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddScoped<IPasswordHasher<Candidate>, PasswordHasher<Candidate>>();
builder.Services.AddScoped<DatabaseSeeder>();

builder.Services.AddScoped<ExamGuru.Api.Controllers.ExamPauseFilter>();
builder.Services.AddControllers(options => options.Filters.AddService<ExamGuru.Api.Controllers.ExamPauseFilter>());
builder.Services.AddEndpointsApiExplorer();

// JSON responses such as question lists benefit from compression on a LAN,
// while HTTPS responses remain disabled unless explicitly enabled.
builder.Services.AddResponseCompression(options =>
{
    options.EnableForHttps = false;
    options.Providers.Add<GzipCompressionProvider>();
});
builder.Services.Configure<GzipCompressionProviderOptions>(options =>
{
    options.Level = CompressionLevel.Fastest;
});

builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition(
        "Bearer",
        new OpenApiSecurityScheme
        {
            Name = "Authorization",
            Type = SecuritySchemeType.Http,
            Scheme = "bearer",
            BearerFormat = "JWT",
            In = ParameterLocation.Header,
            Description = "Enter the JWT token."
        });

    options.AddSecurityRequirement(
        new OpenApiSecurityRequirement
        {
            {
                new OpenApiSecurityScheme
                {
                    Reference = new OpenApiReference
                    {
                        Type = ReferenceType.SecurityScheme,
                        Id = "Bearer"
                    }
                },
                Array.Empty<string>()
            }
        });
});

var app = builder.Build();

if (app.Environment.IsDevelopment() || app.Environment.IsEnvironment("LoadTest"))
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

// Temporarily disabled because the offline LAN deployment currently uses HTTP.
// app.UseHttpsRedirection();

app.UseResponseCompression();
app.UseAuthentication();
app.UseAuthorization();

// Lightweight process liveness check. It deliberately does not hit PostgreSQL.
app.MapGet("/health/live", () => Results.Ok(new
{
    status = "Healthy",
    utc = DateTime.UtcNow
})).AllowAnonymous();

// Readiness verifies that the API can actually reach PostgreSQL.
app.MapGet("/health/ready", async (
    ExamGuruDbContext db,
    CancellationToken ct) =>
{
    try
    {
        return await db.Database.CanConnectAsync(ct)
            ? Results.Ok(new { status = "Ready", utc = DateTime.UtcNow })
            : Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
    }
    catch
    {
        return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
    }
}).AllowAnonymous();

app.MapControllers();

using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    var seeder = services.GetRequiredService<DatabaseSeeder>();
    await seeder.SeedAsync();

    // These composite indexes match the hottest CBT lookups (answer save,
    // question membership and allocation lookup). CREATE INDEX IF NOT EXISTS
    // is idempotent, so existing installations are safe.
    if (builder.Configuration.GetValue<bool?>("Performance:EnsurePerformanceIndexes") ?? true)
    {
        var db = services.GetRequiredService<ExamGuruDbContext>();
        await db.Database.ExecuteSqlRawAsync(
            "CREATE INDEX IF NOT EXISTS \"IX_CandidateAnswers_Session_Question_Perf\" ON \"CandidateAnswers\" (\"ExaminationSessionId\", \"QuestionId\");");
        await db.Database.ExecuteSqlRawAsync(
            "CREATE INDEX IF NOT EXISTS \"IX_SessionQuestions_Session_Question_Perf\" ON \"ExaminationSessionQuestions\" (\"ExaminationSessionId\", \"QuestionId\");");
        await db.Database.ExecuteSqlRawAsync(
            "CREATE INDEX IF NOT EXISTS \"IX_ExaminationCandidates_Candidate_Exam_Perf\" ON \"ExaminationCandidates\" (\"CandidateId\", \"ExaminationId\");");
    }
}

app.Run();

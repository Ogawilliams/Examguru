using System.ComponentModel.DataAnnotations;

using System.Text.Json;

using Microsoft.AspNetCore.Authorization;

using Microsoft.AspNetCore.Mvc;



namespace ExamGuru.Api.Controllers;



[ApiController]

[Route("api/branding")]

public sealed class BrandingController(IWebHostEnvironment environment) : ControllerBase

{

    private static readonly SemaphoreSlim Gate = new(1, 1);

    private string SettingsPath => Path.Combine(environment.ContentRootPath, "App_Data", $"branding.{environment.EnvironmentName}.json");



    [HttpGet, AllowAnonymous]

    public async Task<ActionResult<InstitutionBranding>> Get(CancellationToken ct)

    {

        await Gate.WaitAsync(ct);

        try

        {

            Response.Headers.CacheControl = "no-store";

            if (!System.IO.File.Exists(SettingsPath)) return new InstitutionBranding();

            var text = await System.IO.File.ReadAllTextAsync(SettingsPath, ct);

            return JsonSerializer.Deserialize<InstitutionBranding>(text) ?? new InstitutionBranding();

        }

        finally { Gate.Release(); }

    }



    [HttpPut, Authorize(Roles = "SuperAdministrator")]

    public async Task<ActionResult<InstitutionBranding>> Put(InstitutionBranding request, CancellationToken ct)

    {

        var value = request with { InstitutionName = request.InstitutionName.Trim(), ShortName = request.ShortName.Trim(), Tagline = request.Tagline.Trim() };

        if (string.IsNullOrWhiteSpace(value.InstitutionName)) return BadRequest(new { message = "Institution name is required." });

        if (!ValidLogo(value.LogoDataUrl)) return BadRequest(new { message = "Choose a PNG or JPEG logo smaller than 1 MB." });

        await Gate.WaitAsync(ct);

        try

        {

            Directory.CreateDirectory(Path.GetDirectoryName(SettingsPath)!);

            var temporary = SettingsPath + ".tmp";

            await System.IO.File.WriteAllTextAsync(temporary, JsonSerializer.Serialize(value), ct);

            System.IO.File.Move(temporary, SettingsPath, true);

            return value;

        }

        finally { Gate.Release(); }

    }

    private static bool ValidLogo(string? logo)

    {

        if (string.IsNullOrEmpty(logo)) return true;

        var png = logo.StartsWith("data:image/png;base64,", StringComparison.Ordinal);

        var jpeg = logo.StartsWith("data:image/jpeg;base64,", StringComparison.Ordinal);

        if ((!png && !jpeg) || logo.Length > 1_398_130) return false;

        try

        {

            var bytes = Convert.FromBase64String(logo[(logo.IndexOf(',') + 1)..]);

            if (bytes.Length > 1_048_576) return false;

            return png ? bytes.AsSpan().StartsWith(new byte[] {137,80,78,71,13,10,26,10})

                : bytes.Length >= 3 && bytes[0] == 255 && bytes[1] == 216 && bytes[2] == 255;

        }

        catch (FormatException) { return false; }

    }



}



public sealed record InstitutionBranding

{
    public bool CandidatePasswordRequired { get; init; } = true;


    [StringLength(1_398_130)] public string? LogoDataUrl { get; init; }

    [Required(AllowEmptyStrings = true), StringLength(160)] public string InstitutionName { get; init; } = "";

    [Required(AllowEmptyStrings = true), StringLength(30)] public string ShortName { get; init; } = "";

    [Required(AllowEmptyStrings = true), StringLength(200)] public string Tagline { get; init; } = "";

    [Required, RegularExpression("^#[0-9a-fA-F]{6}$")] public string BrandColor { get; init; } = "#0b4778";

}


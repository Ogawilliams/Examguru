using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class User : BaseEntity
{
    private User()
    {
    }

    public User(
        string fullName,
        string username,
        string passwordHash)
    {
        FullName =
            Require(
                fullName,
                nameof(fullName));

        Username =
            Require(
                username,
                nameof(username))
            .ToLowerInvariant();

        PasswordHash =
            Require(
                passwordHash,
                nameof(passwordHash));
    }

    public string FullName { get; private set; }
        = string.Empty;

    public string Username { get; private set; }
        = string.Empty;

    public string PasswordHash { get; private set; }
        = string.Empty;

    public string? Email { get; private set; }

    public string? PhoneNumber { get; private set; }

    public bool IsActive { get; private set; }
        = true;

    public bool MustChangePassword { get; private set; }
        = true;

    public DateTime? LastLoginAtUtc { get; private set; }

    public ICollection<UserRole> UserRoles
    {
        get;
        private set;
    } = new List<UserRole>();

    // =========================================================
    // LOGIN
    // =========================================================

    public void RecordLogin()
    {
        LastLoginAtUtc =
            DateTime.UtcNow;
    }

    // =========================================================
    // PROFILE
    // =========================================================

    public void UpdateProfile(
        string fullName,
        string? email,
        string? phoneNumber)
    {
        FullName =
            Require(
                fullName,
                nameof(fullName));

        Email =
            string.IsNullOrWhiteSpace(email)
                ? null
                : email.Trim();

        PhoneNumber =
            string.IsNullOrWhiteSpace(phoneNumber)
                ? null
                : phoneNumber.Trim();

        UpdatedAtUtc =
            DateTime.UtcNow;
    }

    // =========================================================
    // PASSWORD
    // =========================================================

    public void SetPasswordHash(
        string passwordHash,
        bool requirePasswordChange = true)
    {
        PasswordHash =
            Require(
                passwordHash,
                nameof(passwordHash));

        MustChangePassword =
            requirePasswordChange;

        UpdatedAtUtc =
            DateTime.UtcNow;
    }

    public void MarkPasswordChanged()
    {
        MustChangePassword = false;

        UpdatedAtUtc =
            DateTime.UtcNow;
    }

    // =========================================================
    // ACCOUNT STATUS
    // =========================================================

    public void Activate()
    {
        IsActive = true;

        UpdatedAtUtc =
            DateTime.UtcNow;
    }

    public void Deactivate()
    {
        IsActive = false;

        UpdatedAtUtc =
            DateTime.UtcNow;
    }

    // =========================================================
    // VALIDATION
    // =========================================================

    private static string Require(
        string value,
        string name)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new ArgumentException(
                $"{name} is required.");
        }

        return value.Trim();
    }
}
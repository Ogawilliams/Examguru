using ExamGuru.Domain.Common;

namespace ExamGuru.Domain.Entities;

public sealed class Role : BaseEntity
{
    private Role() { }
    public Role(string name, string? description = null)
    {
        Name = string.IsNullOrWhiteSpace(name) ? throw new ArgumentException("Role name is required.") : name.Trim();
        Description = description?.Trim();
    }

    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public ICollection<UserRole> UserRoles { get; private set; } = new List<UserRole>();
}

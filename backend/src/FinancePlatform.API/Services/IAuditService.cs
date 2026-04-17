namespace FinancePlatform.API.Services;

public interface IAuditService
{
    Task LogAsync(Guid? userId, string action, string? resourceType = null,
        string? resourceId = null, string? ipAddress = null,
        string? userAgent = null, object? metadata = null);
}

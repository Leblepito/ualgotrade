using FinancePlatform.API.Auth;
namespace FinancePlatform.API.Services;

public interface IPermissionService
{
    Task<bool> HasPermission(Guid userId, string permission);
    Task<int> GetLimit(Guid userId, string limitName);
}

public class PermissionService : IPermissionService
{
    private readonly IAuthRepository _repo;
    public PermissionService(IAuthRepository repo) => _repo = repo;

    public async Task<bool> HasPermission(Guid userId, string permission)
    {
        var roles = await _repo.GetRoleCodesAsync(userId, CancellationToken.None);
        if (roles.Contains("admin")) return true;
        var (planCode, _, _) = await _repo.GetEntitlementAsync(userId, CancellationToken.None);
        return permission switch
        {
            "marketplace:sell" => planCode is "pro" or "premium",
            "admin:users" or "admin:audit" => false,
            _ => true,
        };
    }

    public async Task<int> GetLimit(Guid userId, string limitName)
    {
        var roles = await _repo.GetRoleCodesAsync(userId, CancellationToken.None);
        if (roles.Contains("admin")) return int.MaxValue;
        var (planCode, _, maxBacktestsPerDay) = await _repo.GetEntitlementAsync(userId, CancellationToken.None);
        return limitName switch
        {
            "bot:manage" => planCode switch { "free" => 1, "pro" => 3, _ => int.MaxValue },
            "backtest:run" => maxBacktestsPerDay,
            "alert:create" => planCode switch { "free" => 3, "pro" => 20, _ => int.MaxValue },
            _ => int.MaxValue,
        };
    }
}

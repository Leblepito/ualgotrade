using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "admin")]
public sealed class AdminController : ControllerBase
{
    private readonly PostgresAuthRepository _repo;

    public AdminController(PostgresAuthRepository repo)
    {
        _repo = repo;
    }

    /// <summary>Grant premium subscription to a user by email.</summary>
    [HttpPost("grant-premium")]
    public async Task<IActionResult> GrantPremium([FromBody] GrantPremiumRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Email))
            return BadRequest(new { error = "Email is required." });

        var user = await _repo.FindUserByEmailAsync(request.Email.Trim().ToLowerInvariant(), ct);
        if (user is null)
            return NotFound(new { error = $"User with email '{request.Email}' not found." });

        await _repo.UpsertSubscriptionAsync(
            user.Id,
            planCode: "premium",
            status: "active",
            provider: "admin_grant",
            providerCustomerId: "admin",
            providerSubscriptionId: $"admin_grant_{user.Id}",
            ct,
            periodStart: System.DateTime.UtcNow,
            periodEnd: System.DateTime.UtcNow.AddYears(100));

        return Ok(new { ok = true, email = request.Email, plan = "premium", userId = user.Id });
    }
}

public sealed record GrantPremiumRequest(string Email);

using System;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using FinancePlatform.Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/notifications")]
[Authorize]
public sealed class NotificationDispatchController : ControllerBase
{
    private readonly INotificationDispatcher _dispatcher;

    public NotificationDispatchController(INotificationDispatcher dispatcher)
    {
        _dispatcher = dispatcher;
    }

    /// <summary>Send a test notification to all configured channels for the current user.</summary>
    [HttpPost("test")]
    public async Task<IActionResult> SendTest(CancellationToken ct)
    {
        var userId = AuthService.GetUserId(User);
        var results = await _dispatcher.SendTestAsync(userId, ct);

        return Ok(new
        {
            ok = true,
            channelsSent = results.Count,
            results = results.Select(r => new
            {
                channel = r.Channel.ToString().ToLowerInvariant(),
                success = r.Success,
                error = r.Error
            })
        });
    }
}

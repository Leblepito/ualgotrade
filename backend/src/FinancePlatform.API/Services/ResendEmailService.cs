using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace FinancePlatform.API.Services;

public sealed class ResendOptions
{
    public string ApiKey { get; init; } = string.Empty;
    public string FromEmail { get; init; } = "noreply@u2algo.com";
    public string FromName { get; init; } = "u2Algo";
    public string BaseUrl { get; init; } = "https://u2algo.com";
}

public sealed class ResendEmailService : IEmailService
{
    private readonly HttpClient _httpClient;
    private readonly ResendOptions _options;
    private readonly ILogger<ResendEmailService> _logger;

    public ResendEmailService(HttpClient httpClient, IConfiguration configuration, ILogger<ResendEmailService> logger)
    {
        _httpClient = httpClient;
        _options = configuration.GetSection("Resend").Get<ResendOptions>() ?? new ResendOptions();
        _logger = logger;

        _httpClient.BaseAddress = new Uri("https://api.resend.com");
        if (!string.IsNullOrEmpty(_options.ApiKey))
        {
            _httpClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", _options.ApiKey);
        }
    }

    public async Task SendEmailVerificationAsync(string toEmail, string token, CancellationToken ct = default)
    {
        var verifyUrl = $"{_options.BaseUrl.TrimEnd('/')}/verify-email?token={Uri.EscapeDataString(token)}";

        var payload = new
        {
            from = $"{_options.FromName} <{_options.FromEmail}>",
            to = new[] { toEmail },
            subject = "Verify your email — u2Algo",
            html = $"""
                    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;">
                      <h2>Welcome to u2Algo!</h2>
                      <p>Please verify your email address by clicking the button below:</p>
                      <a href="{verifyUrl}"
                         style="display:inline-block;padding:12px 24px;background:#2563eb;color:#fff;border-radius:6px;text-decoration:none;font-weight:600;">
                        Verify Email
                      </a>
                      <p style="margin-top:16px;font-size:13px;color:#666;">
                        This link expires in 24 hours. If you didn't create an account, ignore this email.
                      </p>
                    </div>
                    """
        };

        await SendAsync(payload, ct);
    }

    public async Task SendPasswordResetAsync(string toEmail, string token, CancellationToken ct = default)
    {
        var resetUrl = $"{_options.BaseUrl.TrimEnd('/')}/reset-password?token={Uri.EscapeDataString(token)}";

        var payload = new
        {
            from = $"{_options.FromName} <{_options.FromEmail}>",
            to = new[] { toEmail },
            subject = "Password Reset — u2Algo",
            html = $"""
                    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;">
                      <h2>Password Reset</h2>
                      <p>Click the button below to reset your password:</p>
                      <a href="{resetUrl}"
                         style="display:inline-block;padding:12px 24px;background:#2563eb;color:#fff;border-radius:6px;text-decoration:none;font-weight:600;">
                        Reset Password
                      </a>
                      <p style="margin-top:16px;font-size:13px;color:#666;">
                        This link expires in 1 hour. If you didn't request a password reset, ignore this email.
                      </p>
                    </div>
                    """
        };

        await SendAsync(payload, ct);
    }

    public async Task SendWelcomeAsync(string toEmail, string displayName, CancellationToken ct = default)
    {
        var name = string.IsNullOrWhiteSpace(displayName) ? "Trader" : displayName;

        var payload = new
        {
            from = $"{_options.FromName} <{_options.FromEmail}>",
            to = new[] { toEmail },
            subject = "Welcome to u2Algo — Your AI Trading Journey Starts Now",
            html = $"""
                    <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
                      <h2 style="color:#00f0ff;">Welcome, {System.Net.WebUtility.HtmlEncode(name)}!</h2>
                      <p style="color:#333;line-height:1.6;">
                        You've joined a growing community of traders using AI-powered analysis.
                        Here's how to get started:
                      </p>
                      <div style="margin:20px 0;">
                        <a href="{_options.BaseUrl}/strategies/new"
                           style="display:inline-block;padding:10px 20px;background:#2563eb;color:#fff;border-radius:6px;text-decoration:none;font-weight:600;margin-right:8px;">
                          Create Strategy
                        </a>
                        <a href="{_options.BaseUrl}/signals"
                           style="display:inline-block;padding:10px 20px;background:#0891b2;color:#fff;border-radius:6px;text-decoration:none;font-weight:600;margin-right:8px;">
                          Explore Signals
                        </a>
                        <a href="{_options.BaseUrl}/backtest"
                           style="display:inline-block;padding:10px 20px;background:#7c3aed;color:#fff;border-radius:6px;text-decoration:none;font-weight:600;">
                          Try Backtest
                        </a>
                      </div>
                      <p style="font-size:13px;color:#666;margin-top:16px;">
                        Free plan includes 3 strategies/day, 3 backtests, and full education access.
                        Upgrade anytime at <a href="{_options.BaseUrl}/pricing" style="color:#2563eb;">u2algo.com/pricing</a>.
                      </p>
                    </div>
                    """
        };

        await SendAsync(payload, ct);
    }

    public async Task SendChurnPreventionAsync(string toEmail, string displayName, DateTime lastLogin, CancellationToken ct = default)
    {
        var name = string.IsNullOrWhiteSpace(displayName) ? "Trader" : displayName;
        var days = (int)(DateTime.UtcNow - lastLogin).TotalDays;

        var payload = new
        {
            from = $"{_options.FromName} <{_options.FromEmail}>",
            to = new[] { toEmail },
            subject = "We miss you at u2Algo",
            html = $"""
                    <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
                      <h2 style="color:#00f0ff;">Hey {System.Net.WebUtility.HtmlEncode(name)}, we miss you!</h2>
                      <p style="color:#333;line-height:1.6;">
                        It's been {days} days since your last visit. While you were away, our AI agents have been busy analyzing markets.
                      </p>
                      <div style="margin:20px 0;">
                        <a href="{_options.BaseUrl}/signals"
                           style="display:inline-block;padding:12px 24px;background:#2563eb;color:#fff;border-radius:6px;text-decoration:none;font-weight:600;">
                          See What You Missed
                        </a>
                      </div>
                      <p style="font-size:13px;color:#666;">
                        Your account and all your strategies are still safe and waiting for you.
                      </p>
                    </div>
                    """
        };

        await SendAsync(payload, ct);
    }

    public async Task SendTrialReminderAsync(string toEmail, string displayName, int daysLeft, CancellationToken ct = default)
    {
        var name = string.IsNullOrWhiteSpace(displayName) ? "Trader" : displayName;
        var urgency = daysLeft <= 1 ? "expires tomorrow" : $"expires in {daysLeft} days";

        var payload = new
        {
            from = $"{_options.FromName} <{_options.FromEmail}>",
            to = new[] { toEmail },
            subject = $"Your u2Algo plan {urgency}",
            html = $"""
                    <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;">
                      <h2 style="color:#ffaa00;">{System.Net.WebUtility.HtmlEncode(name)}, your plan {urgency}</h2>
                      <p style="color:#333;line-height:1.6;">
                        Your current subscription is ending soon. Renew to keep access to Pro/Premium features.
                      </p>
                      <div style="margin:20px 0;">
                        <a href="{_options.BaseUrl}/pricing"
                           style="display:inline-block;padding:12px 24px;background:#2563eb;color:#fff;border-radius:6px;text-decoration:none;font-weight:600;">
                          Renew Now
                        </a>
                      </div>
                      <p style="font-size:13px;color:#666;">
                        After expiry, your account will revert to the Free plan. Your data and strategies will be preserved.
                      </p>
                    </div>
                    """
        };

        await SendAsync(payload, ct);
    }

    private async Task SendAsync(object payload, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(_options.ApiKey))
        {
            _logger.LogWarning("Resend API key not configured — email not sent");
            return;
        }

        try
        {
            var json = JsonSerializer.Serialize(payload);
            var content = new StringContent(json, Encoding.UTF8, "application/json");
            var response = await _httpClient.PostAsync("/emails", content, ct);
            if (!response.IsSuccessStatusCode)
            {
                var body = await response.Content.ReadAsStringAsync(ct);
                _logger.LogError("Resend API error {StatusCode}: {Body}", (int)response.StatusCode, body);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send email via Resend");
        }
    }
}

namespace FinancePlatform.API.Services;

public interface IEmailService
{
    Task SendEmailVerificationAsync(string toEmail, string token, CancellationToken ct = default);
    Task SendPasswordResetAsync(string toEmail, string token, CancellationToken ct = default);
    Task SendWelcomeAsync(string toEmail, string displayName, CancellationToken ct = default);
    Task SendChurnPreventionAsync(string toEmail, string displayName, DateTime lastLogin, CancellationToken ct = default);
    Task SendTrialReminderAsync(string toEmail, string displayName, int daysLeft, CancellationToken ct = default);
}

namespace FinancePlatform.API.Services;

public interface IEmailService
{
    Task SendEmailVerificationAsync(string toEmail, string token, CancellationToken ct = default);
    Task SendPasswordResetAsync(string toEmail, string token, CancellationToken ct = default);
    Task SendWelcomeAsync(string toEmail, string displayName, CancellationToken ct = default);
}

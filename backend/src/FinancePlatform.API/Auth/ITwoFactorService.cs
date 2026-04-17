namespace FinancePlatform.API.Auth;

public record TwoFactorSetupResult(string Secret, string QrCodeUri, string[] BackupCodes);

public interface ITwoFactorService
{
    TwoFactorSetupResult GenerateSetup(string email);
    bool ValidateTotp(string secret, string code);
    string[] GenerateBackupCodes();
    string HashBackupCode(string code);
    bool VerifyBackupCode(string code, string hash);
}

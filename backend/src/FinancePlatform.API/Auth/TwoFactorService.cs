using System.Security.Cryptography;
using Microsoft.AspNetCore.Identity;
using OtpNet;

namespace FinancePlatform.API.Auth;

public class TwoFactorService : ITwoFactorService
{
    private const string Issuer = "u2Algo";
    private readonly PasswordHasher<string> _hasher = new();

    public TwoFactorSetupResult GenerateSetup(string email)
    {
        var secret = KeyGeneration.GenerateRandomKey(20);
        var base32Secret = Base32Encoding.ToString(secret);
        var qrUri = $"otpauth://totp/{Issuer}:{email}?secret={base32Secret}&issuer={Issuer}&digits=6&period=30";
        var backupCodes = GenerateBackupCodes();
        return new TwoFactorSetupResult(base32Secret, qrUri, backupCodes);
    }

    public bool ValidateTotp(string base32Secret, string code)
    {
        var secret = Base32Encoding.ToBytes(base32Secret);
        var totp = new Totp(secret);
        return totp.VerifyTotp(code, out _, new VerificationWindow(previous: 1, future: 1));
    }

    public string[] GenerateBackupCodes()
    {
        var codes = new string[10];
        for (int i = 0; i < 10; i++)
            codes[i] = RandomNumberGenerator.GetInt32(10000000, 99999999).ToString();
        return codes;
    }

    public string HashBackupCode(string code) => _hasher.HashPassword("backup", code);

    public bool VerifyBackupCode(string code, string hash) =>
        _hasher.VerifyHashedPassword("backup", hash, code) != PasswordVerificationResult.Failed;
}

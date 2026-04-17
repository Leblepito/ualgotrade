using Xunit;
using FluentAssertions;
using OtpNet;
using FinancePlatform.API.Auth;

namespace FinancePlatform.Tests.Auth;

public class TwoFactorServiceTests
{
    private readonly TwoFactorService _sut = new();

    [Fact]
    public void GenerateSetup_ReturnsValidQrUri()
    {
        var result = _sut.GenerateSetup("test@example.com");
        result.QrCodeUri.Should().Contain("otpauth://totp/u2Algo:test@example.com");
        result.Secret.Should().NotBeNullOrEmpty();
        result.BackupCodes.Should().HaveCount(10);
    }

    [Fact]
    public void ValidateTotp_WithCorrectCode_ReturnsTrue()
    {
        var secret = KeyGeneration.GenerateRandomKey(20);
        var base32 = Base32Encoding.ToString(secret);
        var totp = new Totp(secret);
        var code = totp.ComputeTotp();

        _sut.ValidateTotp(base32, code).Should().BeTrue();
    }

    [Fact]
    public void ValidateTotp_WithWrongCode_ReturnsFalse()
    {
        var secret = KeyGeneration.GenerateRandomKey(20);
        var base32 = Base32Encoding.ToString(secret);

        _sut.ValidateTotp(base32, "000000").Should().BeFalse();
    }

    [Fact]
    public void BackupCode_HashAndVerify_Works()
    {
        var code = "12345678";
        var hash = _sut.HashBackupCode(code);
        _sut.VerifyBackupCode(code, hash).Should().BeTrue();
        _sut.VerifyBackupCode("wrong", hash).Should().BeFalse();
    }
}

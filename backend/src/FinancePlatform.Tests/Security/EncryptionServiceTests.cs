using FluentAssertions;
using FinancePlatform.Infrastructure.Security;

namespace FinancePlatform.Tests.Security;

public class EncryptionServiceTests
{
    private readonly EncryptionService _sut;

    public EncryptionServiceTests()
    {
        var key = Convert.ToBase64String(new byte[32] {
            1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,
            17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32
        });
        _sut = new EncryptionService(key);
    }

    [Fact]
    public void Encrypt_Decrypt_RoundTrip()
    {
        var plaintext = "my-secret-totp-key-JBSWY3DPEHPK3PXP";
        var ciphertext = _sut.Encrypt(plaintext);
        var decrypted = _sut.Decrypt(ciphertext);

        ciphertext.Should().NotBe(plaintext);
        decrypted.Should().Be(plaintext);
    }

    [Fact]
    public void Encrypt_ProducesDifferentCiphertextEachTime()
    {
        var plaintext = "same-input";
        var c1 = _sut.Encrypt(plaintext);
        var c2 = _sut.Encrypt(plaintext);
        c1.Should().NotBe(c2);
    }

    [Fact]
    public void Decrypt_TamperedCiphertext_Throws()
    {
        var ciphertext = _sut.Encrypt("test");
        var bytes = Convert.FromBase64String(ciphertext);
        bytes[bytes.Length - 1] ^= 0xFF;
        var tampered = Convert.ToBase64String(bytes);

        Action act = () => _sut.Decrypt(tampered);
        act.Should().Throw<System.Security.Cryptography.CryptographicException>();
    }
}

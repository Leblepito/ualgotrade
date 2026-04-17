using FinancePlatform.API.Auth;
using FluentAssertions;

namespace FinancePlatform.Tests.Auth;

public class RefreshTokenTests
{
    [Fact]
    public void Generate_ProducesUniqueTokens()
    {
        var t1 = RefreshToken.Generate();
        var t2 = RefreshToken.Generate();

        t1.Should().NotBeNullOrWhiteSpace();
        t2.Should().NotBeNullOrWhiteSpace();
        t1.Should().NotBe(t2);
    }

    [Fact]
    public void Hash_ReturnsSameHashForSameInput()
    {
        var token = RefreshToken.Generate();
        var h1 = RefreshToken.Hash(token);
        var h2 = RefreshToken.Hash(token);

        h1.Should().Be(h2);
    }

    [Fact]
    public void Hash_ReturnsDifferentHashForDifferentInput()
    {
        var h1 = RefreshToken.Hash("token-a");
        var h2 = RefreshToken.Hash("token-b");

        h1.Should().NotBe(h2);
    }

    [Fact]
    public void Hash_Returns64CharHex()
    {
        var hash = RefreshToken.Hash("any-token");

        hash.Should().HaveLength(64); // SHA256 → 32 bytes → 64 hex chars
        hash.Should().MatchRegex("^[a-f0-9]+$");
    }
}

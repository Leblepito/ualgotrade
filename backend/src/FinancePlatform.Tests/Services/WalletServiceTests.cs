using FinancePlatform.API.Services;
using FluentAssertions;
using Npgsql;

namespace FinancePlatform.Tests.Services;

public class WalletServiceTests
{
    private readonly WalletService _sut;

    public WalletServiceTests()
    {
        // WalletService only needs NpgsqlDataSource for DB methods;
        // the tests below exercise pure in-memory logic (packages, pricing, validation).
        var dataSource = NpgsqlDataSource.Create("Host=localhost;Database=test");
        _sut = new WalletService(dataSource);
    }

    [Fact]
    public void GetCoinPackages_Returns4Packages()
    {
        var packages = _sut.GetCoinPackages();
        packages.Should().HaveCount(4);
        packages.Should().Contain(p => p.Id == "starter");
        packages.Should().Contain(p => p.Id == "mega");
    }

    [Fact]
    public void CalculatePrice_ValidPackage_ReturnsPackagePrice()
    {
        var (coins, cents) = _sut.CalculatePrice(0, "popular");
        coins.Should().Be(5000);
        cents.Should().Be(1999);
    }

    [Fact]
    public void CalculatePrice_CustomAmount_CalculatesCorrectly()
    {
        var (coins, cents) = _sut.CalculatePrice(1000, null);
        coins.Should().Be(1000);
        cents.Should().Be(500); // 1000 * 0.005 * 100 = 500 cents ($5.00)
    }

    [Fact]
    public void CalculatePrice_BelowMinimum_Throws()
    {
        var act = () => _sut.CalculatePrice(50, null);
        act.Should().Throw<ArgumentException>().WithMessage("*Minimum*100*");
    }

    [Fact]
    public void CalculatePrice_UnknownPackage_Throws()
    {
        var act = () => _sut.CalculatePrice(0, "nonexistent");
        act.Should().Throw<ArgumentException>().WithMessage("*Unknown package*");
    }

    [Fact]
    public async Task Debit_NegativeAmount_ThrowsArgumentException()
    {
        var act = () => _sut.DebitAsync(Guid.NewGuid(), -100, "test", null, null);
        await act.Should().ThrowAsync<ArgumentException>().WithMessage("*positive*");
    }
}

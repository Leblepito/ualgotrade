using System.Net.Http;
using System.Reflection;
using FinancePlatform.API.Services;
using FluentAssertions;
using Microsoft.Extensions.Logging;
using Moq;

namespace FinancePlatform.Tests.Services;

public class FundingRateServiceTests : IDisposable
{
    private readonly Mock<CoinalyzeFundingScraper> _scraperMock;
    private readonly FundingRateService _sut;

    public FundingRateServiceTests()
    {
        _scraperMock = new Mock<CoinalyzeFundingScraper>(Mock.Of<ILogger<CoinalyzeFundingScraper>>(), Mock.Of<IHttpClientFactory>());
        _sut = new FundingRateService(_scraperMock.Object);
        ClearStaticCache();
    }

    public void Dispose()
    {
        ClearStaticCache();
    }

    private static void ClearStaticCache()
    {
        var type = typeof(FundingRateService);
        var flags = BindingFlags.Static | BindingFlags.NonPublic;

        type.GetField("CachedCurrent", flags)!.SetValue(null, null);
        type.GetField("CachedPredicted", flags)!.SetValue(null, null);
        type.GetField("CachedAt", flags)!.SetValue(null, null);

        var symbolCache = type.GetField("SymbolCache", flags)!.GetValue(null) as System.Collections.IDictionary;
        symbolCache?.Clear();

        var historyCache = type.GetField("HistoryCache", flags)!.GetValue(null) as System.Collections.IDictionary;
        historyCache?.Clear();
    }

    [Fact]
    public async Task GetBtcFundingRateAsync_ReturnsCachedData_WhenCacheValid()
    {
        // Arrange — first call populates the cache
        _scraperMock
            .Setup(s => s.GetBtcAggregatedFundingRateAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync((0.01m, 0.02m));

        await _sut.GetBtcFundingRateAsync(CancellationToken.None);

        // Act — second call should use cache, not call scraper again
        var (current, predicted, _) = await _sut.GetBtcFundingRateAsync(CancellationToken.None);

        // Assert
        current.Should().Be(0.01m);
        predicted.Should().Be(0.02m);
        _scraperMock.Verify(
            s => s.GetBtcAggregatedFundingRateAsync(It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Fact]
    public async Task GetBtcFundingRateAsync_FetchesNewData_WhenCacheExpired()
    {
        // Arrange — populate cache then force expiry
        _scraperMock
            .Setup(s => s.GetBtcAggregatedFundingRateAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync((0.01m, 0.02m));

        await _sut.GetBtcFundingRateAsync(CancellationToken.None);

        // Force cache expiry by setting CachedAt to 2 minutes ago
        var type = typeof(FundingRateService);
        var flags = BindingFlags.Static | BindingFlags.NonPublic;
        type.GetField("CachedAt", flags)!
            .SetValue(null, (DateTimeOffset?)DateTimeOffset.UtcNow.AddMinutes(-2));

        _scraperMock
            .Setup(s => s.GetBtcAggregatedFundingRateAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync((0.05m, 0.06m));

        // Act
        var (current, predicted, _) = await _sut.GetBtcFundingRateAsync(CancellationToken.None);

        // Assert
        current.Should().Be(0.05m);
        predicted.Should().Be(0.06m);
        _scraperMock.Verify(
            s => s.GetBtcAggregatedFundingRateAsync(It.IsAny<CancellationToken>()),
            Times.Exactly(2));
    }

    [Fact]
    public async Task GetSymbolFundingRateAsync_ValidSymbol_ReturnsRate()
    {
        // Arrange
        _scraperMock
            .Setup(s => s.GetBinanceFundingRatePercentAsync("ETHUSDT", It.IsAny<CancellationToken>()))
            .ReturnsAsync(0.035m);

        // Act
        var (rate, fetchedAt) = await _sut.GetSymbolFundingRateAsync("ethusdt", CancellationToken.None);

        // Assert
        rate.Should().Be(0.035m);
        fetchedAt.Should().BeCloseTo(DateTimeOffset.UtcNow, TimeSpan.FromSeconds(5));
    }

    [Fact]
    public async Task GetHistoricalFundingRatesAsync_ReturnsList()
    {
        // Arrange
        var expected = new List<CoinalyzeFundingScraper.FundingRateHistoryDto>
        {
            new(1700000000000, 0.01m, 1.0m),
            new(1700003600000, 0.02m, 2.0m),
        };

        _scraperMock
            .Setup(s => s.GetBinanceHistoricalFundingRatesAsync(
                "BTCUSDT", 10, null, null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(expected);

        // Act
        var result = await _sut.GetHistoricalFundingRatesAsync("BTCUSDT", 10, null, null, CancellationToken.None);

        // Assert
        result.Should().HaveCount(2);
        result[0].Rate.Should().Be(0.01m);
        result[1].Rate.Should().Be(0.02m);
    }
}

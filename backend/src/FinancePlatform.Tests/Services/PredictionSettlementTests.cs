using FluentAssertions;

namespace FinancePlatform.Tests.Services;

public class PredictionSettlementTests
{
    private static bool IsWinningPrediction(string direction, decimal entryPrice, decimal exitPrice)
        => direction == "UP" ? exitPrice > entryPrice : exitPrice < entryPrice;

    private static long CalculatePayout(long amount, decimal multiplier)
        => (long)(amount * multiplier);

    [Fact]
    public void PriceUp_DirectionUp_Wins()
    {
        IsWinningPrediction("UP", 60000m, 60500m).Should().BeTrue();
    }

    [Fact]
    public void PriceDown_DirectionUp_Loses()
    {
        IsWinningPrediction("UP", 60000m, 59500m).Should().BeFalse();
    }

    [Fact]
    public void PriceDown_DirectionDown_Wins()
    {
        IsWinningPrediction("DOWN", 60000m, 59500m).Should().BeTrue();
    }

    [Fact]
    public void PriceEqual_NeitherWins()
    {
        IsWinningPrediction("UP", 60000m, 60000m).Should().BeFalse();
        IsWinningPrediction("DOWN", 60000m, 60000m).Should().BeFalse();
    }

    [Fact]
    public void WinPayout_CorrectMultiplier()
    {
        CalculatePayout(1000, 1.85m).Should().Be(1850);
        CalculatePayout(500, 1.85m).Should().Be(925);
    }
}

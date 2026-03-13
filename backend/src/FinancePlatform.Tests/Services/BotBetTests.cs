using FluentAssertions;

namespace FinancePlatform.Tests.Services;

public class BotBetTests
{
    private const decimal PayoutMultiplier = 2.00m;

    private static bool IsValidPrediction(string? prediction)
    {
        var normalized = prediction?.ToUpperInvariant() ?? "";
        return normalized is "WIN" or "LOSS";
    }

    private static bool IsValidAmount(long amount)
        => amount >= 100 && amount <= 50000;

    [Theory]
    [InlineData("WIN", true)]
    [InlineData("LOSS", true)]
    [InlineData("win", true)]
    [InlineData("loss", true)]
    [InlineData("DRAW", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void ValidatePrediction(string? prediction, bool expected)
    {
        IsValidPrediction(prediction).Should().Be(expected);
    }

    [Theory]
    [InlineData(99, false)]
    [InlineData(100, true)]
    [InlineData(50000, true)]
    [InlineData(50001, false)]
    public void ValidateAmount(long amount, bool expected)
    {
        IsValidAmount(amount).Should().Be(expected);
    }

    [Fact]
    public void WinPayout_CorrectMultiplier()
    {
        var payout = (long)(1000 * PayoutMultiplier);
        payout.Should().Be(2000);
    }

    [Fact]
    public void LosePayout_Zero()
    {
        var won = false;
        var payout = won ? (long)(500 * PayoutMultiplier) : 0;
        payout.Should().Be(0);
    }
}

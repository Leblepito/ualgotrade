using FinancePlatform.API.Validators;
using FinancePlatform.Domain.Models;
using FluentAssertions;

namespace FinancePlatform.Tests.Validators;

public class BacktestRequestValidatorTests
{
    private readonly BacktestRequestValidator _validator = new();

    private static BacktestRequest ValidRequest() => new()
    {
        Symbol = "BTCUSDT",
        Timeframe = "4h",
        StartDate = DateTime.UtcNow.AddDays(-30),
        EndDate = DateTime.UtcNow,
        InitialWallet = 1000m,
        StopLossPercent = 2m,
        TakeProfitPercent = 4m,
        PositionSizePercent = 100m
    };

    [Fact]
    public void ValidRequest_Passes()
    {
        var result = _validator.Validate(ValidRequest());
        result.IsValid.Should().BeTrue();
    }

    [Fact]
    public void EmptySymbol_Fails()
    {
        var request = ValidRequest();
        request.Symbol = "";
        var result = _validator.Validate(request);
        result.IsValid.Should().BeFalse();
    }

    [Fact]
    public void LowercaseSymbol_Fails()
    {
        var request = ValidRequest();
        request.Symbol = "btcusdt";
        var result = _validator.Validate(request);
        result.IsValid.Should().BeFalse();
    }

    [Fact]
    public void InvalidTimeframe_Fails()
    {
        var request = ValidRequest();
        request.Timeframe = "2w";
        var result = _validator.Validate(request);
        result.IsValid.Should().BeFalse();
    }

    [Fact]
    public void StartAfterEnd_Fails()
    {
        var request = ValidRequest();
        request.StartDate = DateTime.UtcNow;
        request.EndDate = DateTime.UtcNow.AddDays(-30);
        var result = _validator.Validate(request);
        result.IsValid.Should().BeFalse();
    }

    [Fact]
    public void NegativeWallet_Fails()
    {
        var request = ValidRequest();
        request.InitialWallet = -100m;
        var result = _validator.Validate(request);
        result.IsValid.Should().BeFalse();
    }

    [Fact]
    public void StopLossTooHigh_Fails()
    {
        var request = ValidRequest();
        request.StopLossPercent = 60m;
        var result = _validator.Validate(request);
        result.IsValid.Should().BeFalse();
    }
}

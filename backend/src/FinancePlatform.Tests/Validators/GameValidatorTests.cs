using FinancePlatform.API.Controllers;
using FinancePlatform.API.Validators;
using FluentAssertions;

namespace FinancePlatform.Tests.Validators;

public class PlaceBotBetRequestValidatorTests
{
    private readonly PlaceBotBetRequestValidator _validator = new();

    private static PlaceBotBetRequest ValidRequest() => new()
    {
        TradeId = "trade_123",
        Prediction = "WIN",
        Amount = 500
    };

    [Fact]
    public void ValidRequest_Passes()
    {
        var result = _validator.Validate(ValidRequest());
        result.IsValid.Should().BeTrue();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    public void EmptyTradeId_Fails(string? tradeId)
    {
        var req = ValidRequest();
        req.TradeId = tradeId;
        var result = _validator.Validate(req);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "TradeId");
    }

    [Theory]
    [InlineData("DRAW")]
    [InlineData("TIE")]
    [InlineData("")]
    public void InvalidPrediction_Fails(string prediction)
    {
        var req = ValidRequest();
        req.Prediction = prediction;
        var result = _validator.Validate(req);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "Prediction");
    }

    [Theory]
    [InlineData("WIN")]
    [InlineData("LOSS")]
    [InlineData("win")]
    [InlineData("loss")]
    public void ValidPrediction_Passes(string prediction)
    {
        var req = ValidRequest();
        req.Prediction = prediction;
        var result = _validator.Validate(req);
        result.IsValid.Should().BeTrue();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(99)]
    [InlineData(50001)]
    [InlineData(-1)]
    public void InvalidAmount_Fails(long amount)
    {
        var req = ValidRequest();
        req.Amount = amount;
        var result = _validator.Validate(req);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "Amount");
    }

    [Theory]
    [InlineData(100)]
    [InlineData(50000)]
    [InlineData(25000)]
    public void ValidAmount_Passes(long amount)
    {
        var req = ValidRequest();
        req.Amount = amount;
        var result = _validator.Validate(req);
        result.IsValid.Should().BeTrue();
    }
}

public class PlacePredictionRequestValidatorTests
{
    private readonly PlacePredictionRequestValidator _validator = new();

    private static PlacePredictionRequest ValidRequest() => new()
    {
        Symbol = "BTCUSDT",
        Direction = "UP",
        DurationMinutes = 15,
        Amount = 1000
    };

    [Fact]
    public void ValidRequest_Passes()
    {
        var result = _validator.Validate(ValidRequest());
        result.IsValid.Should().BeTrue();
    }

    [Theory]
    [InlineData("XRPUSDT")]
    [InlineData("DOGEUSDT")]
    [InlineData("")]
    public void InvalidSymbol_Fails(string symbol)
    {
        var req = ValidRequest();
        req.Symbol = symbol;
        var result = _validator.Validate(req);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "Symbol");
    }

    [Theory]
    [InlineData("BTCUSDT")]
    [InlineData("ETHUSDT")]
    [InlineData("SOLUSDT")]
    [InlineData("BNBUSDT")]
    public void ValidSymbol_Passes(string symbol)
    {
        var req = ValidRequest();
        req.Symbol = symbol;
        var result = _validator.Validate(req);
        result.IsValid.Should().BeTrue();
    }

    [Theory]
    [InlineData("LEFT")]
    [InlineData("")]
    public void InvalidDirection_Fails(string direction)
    {
        var req = ValidRequest();
        req.Direction = direction;
        var result = _validator.Validate(req);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "Direction");
    }

    [Theory]
    [InlineData(1)]
    [InlineData(10)]
    [InlineData(30)]
    [InlineData(120)]
    public void InvalidDuration_Fails(int duration)
    {
        var req = ValidRequest();
        req.DurationMinutes = duration;
        var result = _validator.Validate(req);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "DurationMinutes");
    }

    [Theory]
    [InlineData(5)]
    [InlineData(15)]
    [InlineData(60)]
    [InlineData(240)]
    public void ValidDuration_Passes(int duration)
    {
        var req = ValidRequest();
        req.DurationMinutes = duration;
        var result = _validator.Validate(req);
        result.IsValid.Should().BeTrue();
    }
}

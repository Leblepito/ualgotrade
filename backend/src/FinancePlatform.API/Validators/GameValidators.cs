using FluentValidation;
using FinancePlatform.API.Controllers;

namespace FinancePlatform.API.Validators;

public sealed class PlaceBotBetRequestValidator : AbstractValidator<PlaceBotBetRequest>
{
    public PlaceBotBetRequestValidator()
    {
        RuleFor(x => x.TradeId)
            .NotEmpty().WithMessage("TradeId is required.")
            .MaximumLength(100).WithMessage("TradeId must not exceed 100 characters.");

        RuleFor(x => x.Prediction)
            .NotEmpty().WithMessage("Prediction is required.")
            .Must(p => p != null && (p.Equals("WIN", StringComparison.OrdinalIgnoreCase)
                                  || p.Equals("LOSS", StringComparison.OrdinalIgnoreCase)))
            .WithMessage("Prediction must be WIN or LOSS.");

        RuleFor(x => x.Amount)
            .InclusiveBetween(100, 50_000).WithMessage("Amount must be between 100 and 50,000 u2Coin.");
    }
}

public sealed class PlacePredictionRequestValidator : AbstractValidator<PlacePredictionRequest>
{
    private static readonly string[] AllowedSymbols = { "BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT" };
    private static readonly int[] AllowedDurations = { 5, 15, 60, 240 };

    public PlacePredictionRequestValidator()
    {
        RuleFor(x => x.Symbol)
            .NotEmpty().WithMessage("Symbol is required.")
            .Must(s => s != null && AllowedSymbols.Contains(s.ToUpperInvariant()))
            .WithMessage($"Symbol must be one of: {string.Join(", ", AllowedSymbols)}");

        RuleFor(x => x.Direction)
            .NotEmpty().WithMessage("Direction is required.")
            .Must(d => d != null && (d.Equals("UP", StringComparison.OrdinalIgnoreCase)
                                   || d.Equals("DOWN", StringComparison.OrdinalIgnoreCase)))
            .WithMessage("Direction must be UP or DOWN.");

        RuleFor(x => x.DurationMinutes)
            .Must(d => AllowedDurations.Contains(d))
            .WithMessage($"Duration must be one of: {string.Join(", ", AllowedDurations)} minutes.");

        RuleFor(x => x.Amount)
            .InclusiveBetween(100, 50_000).WithMessage("Amount must be between 100 and 50,000 u2Coin.");
    }
}

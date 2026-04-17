using FluentValidation;
using FinancePlatform.Domain.Models;

namespace FinancePlatform.API.Validators;

public sealed class BacktestRequestValidator : AbstractValidator<BacktestRequest>
{
    private static readonly HashSet<string> ValidTimeframes = new(StringComparer.OrdinalIgnoreCase)
    {
        "1m", "3m", "5m", "15m", "30m", "1h", "2h", "4h", "6h", "8h", "12h", "1d", "3d", "1w", "1M"
    };

    public BacktestRequestValidator()
    {
        RuleFor(x => x.Symbol)
            .NotEmpty().WithMessage("Symbol is required.")
            .MaximumLength(20).WithMessage("Symbol must not exceed 20 characters.")
            .Matches("^[A-Z0-9]+$").WithMessage("Symbol must contain only uppercase letters and digits.");

        RuleFor(x => x.Timeframe)
            .NotEmpty().WithMessage("Timeframe is required.")
            .Must(t => ValidTimeframes.Contains(t)).WithMessage("Invalid timeframe.");

        RuleFor(x => x.StartDate)
            .LessThan(x => x.EndDate).WithMessage("Start date must be before end date.");

        RuleFor(x => x.InitialWallet)
            .GreaterThan(0).WithMessage("Initial wallet must be positive.")
            .LessThanOrEqualTo(100_000_000m).WithMessage("Initial wallet too large.");

        RuleFor(x => x.StopLossPercent)
            .InclusiveBetween(0.1m, 50m).WithMessage("Stop loss must be between 0.1% and 50%.");

        RuleFor(x => x.TakeProfitPercent)
            .InclusiveBetween(0.1m, 100m).WithMessage("Take profit must be between 0.1% and 100%.");

        RuleFor(x => x.PositionSizePercent)
            .InclusiveBetween(1m, 100m).WithMessage("Position size must be between 1% and 100%.");
    }
}

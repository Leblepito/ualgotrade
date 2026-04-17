using FluentValidation;
using FinancePlatform.API.Controllers;

namespace FinancePlatform.API.Validators;

public sealed class CreateCompositeAlertRequestValidator : AbstractValidator<CreateCompositeAlertRequest>
{
    public CreateCompositeAlertRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("Alert name is required.")
            .MaximumLength(100).WithMessage("Alert name must not exceed 100 characters.");

        RuleFor(x => x.Symbol)
            .NotEmpty().WithMessage("Symbol is required.")
            .MaximumLength(20);

        RuleFor(x => x.Timeframe)
            .NotEmpty().WithMessage("Timeframe is required.")
            .MaximumLength(5);

        RuleFor(x => x.LogicOperator)
            .NotEmpty()
            .Must(op => op is "AND" or "OR").WithMessage("Logic operator must be 'AND' or 'OR'.");

        RuleFor(x => x.Conditions)
            .NotEmpty().WithMessage("At least one condition is required.")
            .Must(c => c.Count <= 10).WithMessage("Maximum 10 conditions allowed.");

        RuleFor(x => x.MinConfidence)
            .InclusiveBetween(0m, 1m).WithMessage("Min confidence must be between 0 and 1.")
            .When(x => x.MinConfidence.HasValue);

        RuleFor(x => x.Frequency)
            .MaximumLength(20)
            .When(x => x.Frequency is not null);
    }
}

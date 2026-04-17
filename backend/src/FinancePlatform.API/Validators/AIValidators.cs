using FluentValidation;
using FinancePlatform.API.Controllers;

namespace FinancePlatform.API.Validators;

public sealed class ChatRequestValidator : AbstractValidator<ChatRequest>
{
    public ChatRequestValidator()
    {
        RuleFor(x => x.Message)
            .NotEmpty().WithMessage("Message is required.")
            .MaximumLength(4000).WithMessage("Message must not exceed 4000 characters.");
    }
}

public sealed class ExpertChatRequestValidator : AbstractValidator<ExpertChatRequest>
{
    public ExpertChatRequestValidator()
    {
        RuleFor(x => x.Message)
            .NotEmpty().WithMessage("Message is required.")
            .MaximumLength(4000).WithMessage("Message must not exceed 4000 characters.");

        RuleFor(x => x.AgeGroup)
            .NotEmpty().WithMessage("Age group is required.")
            .MaximumLength(20);

        RuleFor(x => x.TradingStyle)
            .NotEmpty().WithMessage("Trading style is required.")
            .MaximumLength(50);
    }
}

public sealed class AnalyzeRequestValidator : AbstractValidator<AnalyzeRequest>
{
    public AnalyzeRequestValidator()
    {
        RuleFor(x => x.Symbol)
            .NotEmpty().WithMessage("Symbol is required.")
            .MaximumLength(20);

        RuleFor(x => x.Timeframe)
            .NotEmpty().WithMessage("Timeframe is required.")
            .MaximumLength(5);
    }
}

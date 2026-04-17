using Microsoft.AspNetCore.Mvc;

namespace FinancePlatform.API.Helpers;

public static class PlanValidationHelper
{
    /// <summary>
    /// Validates a raw plan code string, returning the normalised plan code or an error result.
    /// </summary>
    public static (string? planCode, IActionResult? error) ValidatePlanCode(string? rawPlanCode)
    {
        if (string.IsNullOrWhiteSpace(rawPlanCode))
            return (null, new BadRequestObjectResult(new { error = "planCode is required (pro or premium)." }));

        var planCode = rawPlanCode.ToLowerInvariant();
        if (planCode is not "pro" and not "premium")
            return (null, new BadRequestObjectResult(new { error = "planCode must be 'pro' or 'premium'." }));

        return (planCode, null);
    }
}

namespace FinancePlatform.API.Services;

public sealed class NowPaymentsOptions
{
    public string ApiKey { get; set; } = string.Empty;
    public string IpnSecret { get; set; } = string.Empty;
    public string CallbackUrl { get; set; } = string.Empty;
    public string SuccessUrl { get; set; } = string.Empty;
    public string CancelUrl { get; set; } = string.Empty;
}

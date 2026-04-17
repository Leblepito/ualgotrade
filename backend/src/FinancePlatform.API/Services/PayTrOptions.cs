namespace FinancePlatform.API.Services;

public sealed class PayTrOptions
{
    public string MerchantId { get; set; } = string.Empty;
    public string MerchantKey { get; set; } = string.Empty;
    public string MerchantSalt { get; set; } = string.Empty;
    public string MerchantOkUrl { get; set; } = string.Empty;
    public string MerchantFailUrl { get; set; } = string.Empty;
}

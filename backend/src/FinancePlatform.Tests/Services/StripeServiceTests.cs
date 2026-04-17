using System.Reflection;
using FinancePlatform.API.Services;
using FluentAssertions;
using Microsoft.Extensions.Options;
using Moq;

namespace FinancePlatform.Tests.Services;

public class StripeServiceTests
{
    private readonly StripeService _sut;

    public StripeServiceTests()
    {
        var opts = Options.Create(new StripeOptions
        {
            SecretKey = "sk_test_fake",
            ProPriceId = "price_pro_123",
            PremiumPriceId = "price_premium_456",
            SuccessUrl = "https://example.com/success",
            CancelUrl = "https://example.com/cancel",
        });

        var repoMock = new Mock<API.Auth.PostgresAuthRepository>();
        var discountService = new FirstPurchaseDiscountService(null!, null!);

        _sut = new StripeService(opts, repoMock.Object, discountService);
    }

    [Fact]
    public void GetPriceId_Pro_ReturnsProPriceId()
    {
        _sut.GetPriceId("pro").Should().Be("price_pro_123");
    }

    [Fact]
    public void GetPriceId_Premium_ReturnsPremiumPriceId()
    {
        _sut.GetPriceId("premium").Should().Be("price_premium_456");
    }

    [Fact]
    public void GetPriceId_Unknown_ThrowsArgumentException()
    {
        var act = () => _sut.GetPriceId("enterprise");
        act.Should().Throw<ArgumentException>().WithMessage("*Unknown plan*enterprise*");
    }

    // MapStripeStatus is private static — tested via reflection.
    private static string InvokeMapStripeStatus(string stripeStatus)
    {
        var method = typeof(StripeService)
            .GetMethod("MapStripeStatus", BindingFlags.NonPublic | BindingFlags.Static)!;
        return (string)method.Invoke(null, new object[] { stripeStatus })!;
    }

    [Fact]
    public void MapStripeStatus_Active_ReturnsActive()
    {
        InvokeMapStripeStatus("active").Should().Be("active");
    }

    [Fact]
    public void MapStripeStatus_Canceled_ReturnsCanceled()
    {
        InvokeMapStripeStatus("canceled").Should().Be("canceled");
    }

    [Theory]
    [InlineData("trialing", "trialing")]
    [InlineData("past_due", "past_due")]
    [InlineData("unpaid", "past_due")]
    [InlineData("incomplete", "past_due")]
    [InlineData("incomplete_expired", "expired")]
    [InlineData("unknown_value", "canceled")]
    public void MapStripeStatus_VariousInputs_MapsCorrectly(string input, string expected)
    {
        InvokeMapStripeStatus(input).Should().Be(expected);
    }
}

using System.Net;
using System.Net.Http.Json;
using FluentAssertions;

namespace FinancePlatform.Tests.E2E;

public class PaymentsTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly HttpClient _client;

    public PaymentsTests(CustomWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
    }

    // ── Auth gates ──────────────────────────────────

    [Fact]
    public async Task CreateCheckout_RequiresAuth()
    {
        var response = await _client.PostAsJsonAsync("/api/payments/create-checkout", new
        {
            planCode = "pro"
        });

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task GetSubscription_RequiresAuth()
    {
        var response = await _client.GetAsync("/api/payments/subscription");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Cancel_RequiresAuth()
    {
        var response = await _client.PostAsync("/api/payments/cancel", null);

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Portal_RequiresAuth()
    {
        var response = await _client.PostAsync("/api/payments/portal", null);

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    // ── Webhook security ────────────────────────────

    [Fact]
    public async Task Webhook_NoSignature_RejectsRequest()
    {
        var response = await _client.PostAsync("/api/stripe/webhook",
            new StringContent("{}", System.Text.Encoding.UTF8, "application/json"));

        // Without valid Stripe-Signature, should reject (400 or 500 depending on exception handling)
        response.StatusCode.Should().NotBe(HttpStatusCode.OK);
        response.IsSuccessStatusCode.Should().BeFalse();
    }

    [Fact]
    public async Task Webhook_InvalidSignature_ReturnsBadRequest()
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/stripe/webhook")
        {
            Content = new StringContent("{\"type\":\"fake\"}", System.Text.Encoding.UTF8, "application/json")
        };
        request.Headers.Add("Stripe-Signature", "t=123,v1=invalid_sig");

        var response = await _client.SendAsync(request);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    // ── Security ────────────────────────────────────

    [Fact]
    public async Task Payments_DoNotLeakStripeKeys()
    {
        var response = await _client.PostAsJsonAsync("/api/payments/create-checkout", new
        {
            planCode = "pro"
        });

        var body = await response.Content.ReadAsStringAsync();
        body.Should().NotContain("sk_live_");
        body.Should().NotContain("sk_test_");
        body.Should().NotContain("whsec_");
    }
}

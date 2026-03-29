using System.Net;
using System.Net.Http.Json;
using FluentAssertions;

namespace FinancePlatform.Tests.E2E;

public class CopyTradeTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly HttpClient _client;

    public CopyTradeTests(CustomWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task Leaders_ReturnsOk_Anonymous()
    {
        var response = await _client.GetAsync("/api/copy-trade/leaders");

        // Leaders endpoint is AllowAnonymous — should return 200
        response.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Leaders_ReturnsJsonArray()
    {
        var response = await _client.GetAsync("/api/copy-trade/leaders?limit=5");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadAsStringAsync();
        body.Should().StartWith("["); // JSON array
    }

    [Fact]
    public async Task Subscribe_RequiresAuth()
    {
        var response = await _client.PostAsJsonAsync("/api/copy-trade/subscribe", new
        {
            leaderId = Guid.NewGuid(),
            riskMultiplier = 1.0,
            maxPositionSize = 100
        });

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Unsubscribe_RequiresAuth()
    {
        var response = await _client.DeleteAsync($"/api/copy-trade/{Guid.NewGuid()}");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Subscriptions_RequiresAuth()
    {
        var response = await _client.GetAsync("/api/copy-trade/subscriptions");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Leaders_DoesNotLeakInternalUrls()
    {
        var response = await _client.GetAsync("/api/copy-trade/leaders");
        var body = await response.Content.ReadAsStringAsync();

        body.Should().NotContain("railway.internal");
        body.Should().NotContain("localhost:5432");
    }
}

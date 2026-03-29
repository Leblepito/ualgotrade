using System.Net;
using FluentAssertions;

namespace FinancePlatform.Tests.E2E;

public class AdminAnalyticsTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly HttpClient _client;

    public AdminAnalyticsTests(CustomWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task Analytics_RequiresAdmin()
    {
        var response = await _client.GetAsync("/api/admin/analytics");

        response.StatusCode.Should().BeOneOf(
            HttpStatusCode.Unauthorized, HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task CopyTradeStats_RequiresAdmin()
    {
        var response = await _client.GetAsync("/api/admin/copy-trade/stats");

        response.StatusCode.Should().BeOneOf(
            HttpStatusCode.Unauthorized, HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task GamesStats_RequiresAdmin()
    {
        var response = await _client.GetAsync("/api/admin/games/stats");

        response.StatusCode.Should().BeOneOf(
            HttpStatusCode.Unauthorized, HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task EducationStats_RequiresAdmin()
    {
        var response = await _client.GetAsync("/api/admin/education/stats");

        response.StatusCode.Should().BeOneOf(
            HttpStatusCode.Unauthorized, HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task AdminEndpoints_DoNotLeakInternalUrls()
    {
        var response = await _client.GetAsync("/api/admin/analytics");
        var body = await response.Content.ReadAsStringAsync();

        body.Should().NotContain("railway.internal");
        body.Should().NotContain("localhost:5432");
    }
}

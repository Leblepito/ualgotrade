using System.Net;
using System.Text.Json;
using FluentAssertions;

namespace FinancePlatform.Tests.E2E;

public class HealthEndpointTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly HttpClient _client;

    public HealthEndpointTests(CustomWebApplicationFactory factory)
    {
        _client = factory.CreateClient(new Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
        });
    }

    [Fact]
    public async Task HealthLive_ReturnsOkWithHealthyStatus()
    {
        var response = await _client.GetAsync("/health/live");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        response.Content.Headers.ContentType?.MediaType.Should().Be("application/json");

        var body = await response.Content.ReadAsStringAsync();
        var json = JsonDocument.Parse(body);
        json.RootElement.GetProperty("status").GetString().Should().Be("healthy");
    }

    [Fact]
    public async Task Health_RedirectsToHealthLive()
    {
        var response = await _client.GetAsync("/health");

        response.StatusCode.Should().Be(HttpStatusCode.MovedPermanently);
        response.Headers.Location?.ToString().Should().Contain("/health/live");
    }

    [Fact]
    public async Task HealthReady_RequiresAuth_Returns401()
    {
        var response = await _client.GetAsync("/health/ready");

        // /health/ready requires admin role — anonymous should get 401 or 403
        response.StatusCode.Should().BeOneOf(
            HttpStatusCode.Unauthorized,
            HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Metrics_RequiresAuth_Returns401()
    {
        var response = await _client.GetAsync("/metrics");

        response.StatusCode.Should().BeOneOf(
            HttpStatusCode.Unauthorized,
            HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Swagger_ReturnsOk()
    {
        var response = await _client.GetAsync("/api/docs/v1/swagger.json");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        response.Content.Headers.ContentType?.MediaType.Should().Be("application/json");
    }

    [Fact]
    public async Task NonExistentRoute_Returns404()
    {
        var response = await _client.GetAsync("/api/this-does-not-exist");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task ResponseHeaders_ContainSecurityHeaders()
    {
        var response = await _client.GetAsync("/health/live");

        // Security headers should be present
        response.Headers.Contains("X-Content-Type-Options").Should().BeTrue();
    }
}

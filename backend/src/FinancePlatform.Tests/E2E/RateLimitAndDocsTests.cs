using System.Net;
using FluentAssertions;

namespace FinancePlatform.Tests.E2E;

public class RateLimitAndDocsTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly HttpClient _client;

    public RateLimitAndDocsTests(CustomWebApplicationFactory factory)
    {
        _client = factory.CreateClient(new Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
        });
    }

    // ── Swagger / API docs ──────────────────────────

    [Fact]
    public async Task SwaggerJson_AvailableAtNewPath()
    {
        var response = await _client.GetAsync("/api/docs/v1/swagger.json");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        response.Content.Headers.ContentType?.MediaType.Should().Be("application/json");

        var body = await response.Content.ReadAsStringAsync();
        body.Should().Contain("u2Algo Trading Platform API");
    }

    [Fact]
    public async Task SwaggerUI_AvailableAtDocsPath()
    {
        var response = await _client.GetAsync("/api/docs/index.html");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task SwaggerJson_ContainsBearerAuth()
    {
        var response = await _client.GetAsync("/api/docs/v1/swagger.json");
        var body = await response.Content.ReadAsStringAsync();

        body.Should().Contain("Bearer");
        body.Should().Contain("securitySchemes");
    }

    // ── Health Dashboard ────────────────────────────

    [Fact]
    public async Task HealthDetailed_RequiresAdmin()
    {
        var response = await _client.GetAsync("/api/health/detailed");

        response.StatusCode.Should().BeOneOf(
            HttpStatusCode.Unauthorized, HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task HealthDetailed_DoesNotLeakSecrets()
    {
        var response = await _client.GetAsync("/api/health/detailed");
        var body = await response.Content.ReadAsStringAsync();

        body.Should().NotContain("sk_live_");
        body.Should().NotContain("DATABASE_URL");
        body.Should().NotContain("MASTER_ENCRYPTION_KEY");
    }
}

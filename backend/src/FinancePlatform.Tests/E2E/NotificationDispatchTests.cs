using System.Net;
using FluentAssertions;

namespace FinancePlatform.Tests.E2E;

public class NotificationDispatchTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly HttpClient _client;

    public NotificationDispatchTests(CustomWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task SendTest_RequiresAuth()
    {
        var response = await _client.PostAsync("/api/notifications/test", null);

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task NotificationEndpoint_DoesNotLeakUrls()
    {
        var response = await _client.PostAsync("/api/notifications/test", null);
        var body = await response.Content.ReadAsStringAsync();

        body.Should().NotContain("railway.internal");
        body.Should().NotContain("api.telegram.org");
        body.Should().NotContain("api.resend.com");
    }
}

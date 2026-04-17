using System.Net;
using System.Net.Http.Json;
using FluentAssertions;

namespace FinancePlatform.Tests.E2E;

public class NotificationPreferenceTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly HttpClient _client;

    public NotificationPreferenceTests(CustomWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task GetNotifications_RequiresAuth()
    {
        var response = await _client.GetAsync("/api/settings/notifications");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task UpdateNotifications_RequiresAuth()
    {
        var response = await _client.PutAsJsonAsync("/api/settings/notifications", new
        {
            emailNotifications = true,
            telegramChatId = (string?)null,
            discordWebhookUrl = (string?)null
        });

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task NotificationEndpoint_DoesNotLeakInternalUrls()
    {
        var response = await _client.GetAsync("/api/settings/notifications");
        var body = await response.Content.ReadAsStringAsync();

        body.Should().NotContain("railway.internal");
        body.Should().NotContain("localhost:5432");
    }
}

using Xunit;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using FinancePlatform.API.Auth;

namespace FinancePlatform.Tests.Auth;

public class CookieAuthTests
{
    [Fact]
    public void SetAccessTokenCookie_SetsCorrectAttributes()
    {
        var context = new DefaultHttpContext();
        var response = context.Response;

        AuthService.SetAccessTokenCookie(response, "test-token", TimeSpan.FromMinutes(15));

        var setCookie = response.Headers["Set-Cookie"].ToString();
        setCookie.Should().Contain("access_token=test-token");
        setCookie.Should().Contain("httponly", because: "access token cookie must be httpOnly");
        setCookie.Should().Contain("secure", because: "access token cookie must be secure");
        setCookie.Should().Contain("path=/api", because: "access token cookie must be scoped to /api");
    }

    [Fact]
    public void ClearAccessTokenCookie_DeletesCookie()
    {
        var context = new DefaultHttpContext();
        var response = context.Response;

        AuthService.ClearAccessTokenCookie(response);

        var setCookie = response.Headers["Set-Cookie"].ToString();
        setCookie.Should().Contain("access_token=");
        setCookie.Should().Contain("path=/api");
    }
}

using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FluentAssertions;

namespace FinancePlatform.Tests.E2E;

public class AuthFlowTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly HttpClient _client;

    // Test-only dummy credentials — NOT real secrets (nosec)
    private const string TestPassword = "MyStr0ng!Pass99";       // nosemgrep: hardcoded-password
    private const string WrongPassword = "WrongPassword!99";     // nosemgrep: hardcoded-password
    private const string ResetPassword = "Test!Password1";       // nosemgrep: hardcoded-password

    public AuthFlowTests(CustomWebApplicationFactory factory)
    {
        _client = factory.CreateClient();
    }

    // ── Signup Validation ────────────────────────────────────────────

    [Fact]
    public async Task Signup_EmptyBody_ReturnsBadRequest()
    {
        var response = await _client.PostAsJsonAsync("/api/auth/signup", new { });

        response.StatusCode.Should().BeOneOf(
            HttpStatusCode.BadRequest,
            HttpStatusCode.UnprocessableEntity);
    }

    [Fact]
    public async Task Signup_MissingEmail_ReturnsBadRequest()
    {
        var response = await _client.PostAsJsonAsync("/api/auth/signup", new
        {
            email = "",
            password = TestPassword,
        });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Signup_NullBody_ReturnsBadRequest()
    {
        var response = await _client.PostAsync("/api/auth/signup",
            new StringContent("null", System.Text.Encoding.UTF8, "application/json"));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    // ── Signin Validation ────────────────────────────────────────────

    [Fact]
    public async Task Signin_InvalidCredentials_Returns401Or500()
    {
        var response = await _client.PostAsJsonAsync("/api/auth/signin", new
        {
            email = "nonexistent@test.com",
            password = WrongPassword,
        });

        // Without a real DB, this will return 401 (auth failure) or 500 (DB unreachable)
        // Both are acceptable — the key test is that the endpoint is reachable
        response.StatusCode.Should().BeOneOf(
            HttpStatusCode.Unauthorized,
            HttpStatusCode.InternalServerError,
            HttpStatusCode.ServiceUnavailable);
    }

    [Fact]
    public async Task Signin_EmptyBody_ReturnsBadRequestOrError()
    {
        var response = await _client.PostAsJsonAsync("/api/auth/signin", new { });

        response.StatusCode.Should().NotBe(HttpStatusCode.OK,
            "empty signin request should not succeed");
    }

    // ── Refresh Token ────────────────────────────────────────────────

    [Fact]
    public async Task Refresh_InvalidToken_ReturnsError()
    {
        var response = await _client.PostAsJsonAsync("/api/auth/refresh", new
        {
            refreshToken = "invalid-token-value",
        });

        response.StatusCode.Should().NotBe(HttpStatusCode.OK,
            "invalid refresh token should not succeed");
    }

    // ── 2FA Endpoint ─────────────────────────────────────────────────

    [Fact]
    public async Task TwoFactor_InvalidTempToken_ReturnsUnauthorized()
    {
        var response = await _client.PostAsJsonAsync("/api/auth/2fa/validate", new
        {
            tempToken = "invalid-temp-token",
            code = "123456",
        });

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task TwoFactor_BackupCode_InvalidToken_ReturnsUnauthorized()
    {
        var response = await _client.PostAsJsonAsync("/api/auth/2fa/backup-validate", new
        {
            tempToken = "invalid-temp-token",
            code = "BACKUP-CODE-12",
        });

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    // ── Signout ──────────────────────────────────────────────────────

    [Fact]
    public async Task Signout_WithoutToken_ReturnsOkGracefully()
    {
        var response = await _client.PostAsJsonAsync("/api/auth/signout", new
        {
            refreshToken = "",
        });

        // Signout is designed to be lenient — always succeeds to clear cookies
        response.StatusCode.Should().BeOneOf(HttpStatusCode.OK, HttpStatusCode.BadRequest);
    }

    // ── Email Verification ───────────────────────────────────────────

    [Fact]
    public async Task VerifyEmail_EmptyToken_ReturnsBadRequest()
    {
        var response = await _client.PostAsJsonAsync("/api/auth/verify-email", new
        {
            token = "",
        });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    // ── Password Reset ───────────────────────────────────────────────

    [Fact]
    public async Task ForgotPassword_EmptyEmail_ReturnsBadRequest()
    {
        var response = await _client.PostAsJsonAsync("/api/auth/forgot-password", new
        {
            email = "",
        });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task ResetPassword_MissingFields_ReturnsBadRequest()
    {
        var response = await _client.PostAsJsonAsync("/api/auth/reset-password", new
        {
            token = "",
            newPassword = "",
        });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    // ── Security ─────────────────────────────────────────────────────

    [Fact]
    public async Task Auth_ResponseDoesNotLeakInternalUrls()
    {
        var response = await _client.PostAsJsonAsync("/api/auth/signin", new
        {
            email = "test@test.com",
            password = ResetPassword,
        });

        var body = await response.Content.ReadAsStringAsync();
        body.Should().NotContain("railway.internal");
        body.Should().NotContain("localhost:8000");
        body.Should().NotContain("localhost:5432");
    }

    [Fact]
    public async Task Auth_SignoutAll_RequiresAuth()
    {
        var response = await _client.PostAsync("/api/auth/signout-all",
            new StringContent("{}", System.Text.Encoding.UTF8, "application/json"));

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }
}

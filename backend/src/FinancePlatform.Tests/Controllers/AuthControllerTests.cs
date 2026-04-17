using System;
using System.Collections.Generic;
using System.Net;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Controllers;
using FinancePlatform.API.Services;
using FinancePlatform.Infrastructure.Security;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Moq;

namespace FinancePlatform.Tests.Controllers;

public class AuthControllerTests
{
    private const string ValidEmail = "test@example.com";
    private const string StrongPassword = "MyStr0ng!Pass99";

    private static AuthOptions DefaultOptions() => new()
    {
        SigningKey = new string('A', 64),
        UseRefreshCookie = false,
        RequireEmailVerification = false,
        RefreshTokenDays = 30,
        AccessTokenMinutes = 15,
    };

    private static (AuthController controller, Mock<IAuthService> authMock) CreateController()
    {
        var authMock = new Mock<IAuthService>();
        var options = Options.Create(DefaultOptions());
        var jwt = new JwtTokenService(options);
        var repoMock = new Mock<IAuthRepository>();
        var twoFactorMock = new Mock<ITwoFactorService>();
        var encryptionMock = new Mock<IEncryptionService>();
        var emailMock = new Mock<IEmailService>();
        var loggerMock = new Mock<ILogger<AuthController>>();
        var controller = new AuthController(
            authMock.Object, options, jwt, repoMock.Object,
            twoFactorMock.Object, encryptionMock.Object, emailMock.Object, loggerMock.Object);

        var httpContext = new DefaultHttpContext();
        httpContext.Response.Body = new System.IO.MemoryStream();
        httpContext.Connection.RemoteIpAddress = IPAddress.Loopback;
        controller.ControllerContext = new ControllerContext { HttpContext = httpContext };

        return (controller, authMock);
    }

    // ── SignUp ───────────────────────────────────────────────────────

    [Fact]
    public async Task SignUp_ValidRequest_ReturnsOk()
    {
        var (controller, authMock) = CreateController();
        var userId = Guid.NewGuid();
        var expected = new AuthResponse(
            AccessToken: "jwt-token",
            AccessTokenExpiresAt: DateTimeOffset.UtcNow.AddMinutes(15).ToUnixTimeSeconds(),
            UserId: userId,
            Email: ValidEmail,
            DisplayName: "Test",
            Roles: new List<string>());

        authMock.Setup(s => s.SignUpAsync(
                It.IsAny<SignUpRequest>(),
                It.IsAny<string?>(),
                It.IsAny<IPAddress?>(),
                It.IsAny<HttpResponse>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(expected);

        var request = new SignUpRequest(ValidEmail, StrongPassword, "Test", null);

        var result = await controller.SignUp(request, CancellationToken.None);

        var ok = result.Should().BeOfType<OkObjectResult>().Subject;
        ok.StatusCode.Should().Be(200);
        // Response body should contain user info but NOT the access token (now httpOnly cookie)
        ok.Value.Should().BeEquivalentTo(new
        {
            userId,
            email = ValidEmail,
            displayName = "Test",
            roles = new List<string>(),
        });

        // Access token should be set as an httpOnly cookie
        var setCookie = controller.Response.Headers["Set-Cookie"].ToString();
        setCookie.Should().Contain("access_token=jwt-token");
    }

    [Fact]
    public async Task SignUp_EmptyEmail_ReturnsBadRequest()
    {
        var (controller, _) = CreateController();
        var request = new SignUpRequest("", StrongPassword, null, null);

        var result = await controller.SignUp(request, CancellationToken.None);

        var bad = result.Should().BeOfType<BadRequestObjectResult>().Subject;
        bad.StatusCode.Should().Be(400);
    }

    [Fact]
    public async Task SignUp_WeakPassword_ReturnsBadRequest()
    {
        var (controller, authMock) = CreateController();

        authMock.Setup(s => s.SignUpAsync(
                It.IsAny<SignUpRequest>(),
                It.IsAny<string?>(),
                It.IsAny<IPAddress?>(),
                It.IsAny<HttpResponse>(),
                It.IsAny<CancellationToken>()))
            .ThrowsAsync(new AuthException(
                StatusCodes.Status400BadRequest,
                "Password must include lowercase, uppercase, number, and symbol."));

        var request = new SignUpRequest(ValidEmail, "NoSpecialChar1", null, null);

        var result = await controller.SignUp(request, CancellationToken.None);

        var obj = result.Should().BeOfType<ObjectResult>().Subject;
        obj.StatusCode.Should().Be(400);
    }

    // ── SignIn ───────────────────────────────────────────────────────

    [Fact]
    public async Task SignIn_ValidCredentials_ReturnsTokens()
    {
        var (controller, authMock) = CreateController();
        var userId = Guid.NewGuid();
        var expected = new AuthResponse(
            AccessToken: "jwt-token-here",
            AccessTokenExpiresAt: DateTimeOffset.UtcNow.AddMinutes(15).ToUnixTimeSeconds(),
            UserId: userId,
            Email: ValidEmail,
            DisplayName: null,
            Roles: new List<string> { "user" });

        authMock.Setup(s => s.SignInAsync(
                It.IsAny<SignInRequest>(),
                It.IsAny<string?>(),
                It.IsAny<IPAddress?>(),
                It.IsAny<HttpResponse>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(expected);

        var request = new SignInRequest(ValidEmail, StrongPassword);

        var result = await controller.SignIn(request, CancellationToken.None);

        var ok = result.Should().BeOfType<OkObjectResult>().Subject;
        ok.StatusCode.Should().Be(200);

        // Response body should contain user info but NOT the access token
        ok.Value.Should().BeEquivalentTo(new
        {
            userId,
            email = ValidEmail,
            displayName = (string?)null,
            roles = new List<string> { "user" },
        });

        // Access token should be set as an httpOnly cookie
        var setCookie = controller.Response.Headers["Set-Cookie"].ToString();
        setCookie.Should().Contain("access_token=jwt-token-here");
    }

    [Fact]
    public async Task SignIn_InvalidPassword_ReturnsUnauthorized()
    {
        var (controller, authMock) = CreateController();

        authMock.Setup(s => s.SignInAsync(
                It.IsAny<SignInRequest>(),
                It.IsAny<string?>(),
                It.IsAny<IPAddress?>(),
                It.IsAny<HttpResponse>(),
                It.IsAny<CancellationToken>()))
            .ThrowsAsync(new AuthException(
                StatusCodes.Status401Unauthorized,
                "Invalid email or password."));

        var request = new SignInRequest(ValidEmail, "WrongPassword!99");

        var result = await controller.SignIn(request, CancellationToken.None);

        var obj = result.Should().BeOfType<ObjectResult>().Subject;
        obj.StatusCode.Should().Be(401);
    }

    [Fact]
    public async Task SignIn_LockedAccount_Returns429()
    {
        var (controller, authMock) = CreateController();

        authMock.Setup(s => s.SignInAsync(
                It.IsAny<SignInRequest>(),
                It.IsAny<string?>(),
                It.IsAny<IPAddress?>(),
                It.IsAny<HttpResponse>(),
                It.IsAny<CancellationToken>()))
            .ThrowsAsync(new AuthException(
                StatusCodes.Status429TooManyRequests,
                "Too many failed attempts. Try again later."));

        var request = new SignInRequest(ValidEmail, StrongPassword);

        var result = await controller.SignIn(request, CancellationToken.None);

        var obj = result.Should().BeOfType<ObjectResult>().Subject;
        obj.StatusCode.Should().Be(429);
    }
}

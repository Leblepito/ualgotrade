using System;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Controllers;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;
using Npgsql;

namespace FinancePlatform.Tests.Controllers;

public class AccountControllerTests
{
    private static readonly Guid TestUserId = Guid.NewGuid();
    private const string TestEmail = "user@example.com";
    private const string TestDisplayName = "Test User";

    /// <summary>
    /// Creates a ClaimsPrincipal that mimics a JWT-authenticated user.
    /// </summary>
    private static ClaimsPrincipal CreateAuthenticatedUser(
        Guid? userId = null,
        string? email = null,
        string? displayName = null,
        string[]? roles = null)
    {
        var id = userId ?? TestUserId;
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, id.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, email ?? TestEmail),
            new Claim("display_name", displayName ?? TestDisplayName),
        };

        var identity = new ClaimsIdentity(claims, "TestAuth");

        if (roles is not null)
        {
            foreach (var role in roles)
                identity.AddClaim(new Claim(ClaimTypes.Role, role));
        }

        return new ClaimsPrincipal(identity);
    }

    private static (AccountController controller, Mock<IAuthRepository> repoMock) CreateController(
        ClaimsPrincipal? user = null)
    {
        var repoMock = new Mock<IAuthRepository>();
        var ds = new NpgsqlDataSourceBuilder("Host=localhost;Database=test").Build();
        var hasherMock = new Mock<Microsoft.AspNetCore.Identity.IPasswordHasher<AuthService.PasswordHasherUser>>();
        var controller = new AccountController(repoMock.Object, ds, hasherMock.Object);

        var httpContext = new DefaultHttpContext
        {
            User = user ?? new ClaimsPrincipal(new ClaimsIdentity()) // unauthenticated by default
        };
        controller.ControllerContext = new ControllerContext { HttpContext = httpContext };

        return (controller, repoMock);
    }

    // ── Me ───────────────────────────────────────────────────────────

    [Fact]
    public async Task Me_AuthenticatedUser_ReturnsUserInfo()
    {
        var user = CreateAuthenticatedUser(roles: new[] { "user" });
        var (controller, repoMock) = CreateController(user);

        repoMock.Setup(r => r.GetEntitlementAsync(TestUserId, It.IsAny<CancellationToken>()))
                .ReturnsAsync(("premium", 10, 50));

        var result = await controller.Me(CancellationToken.None);

        var ok = result.Should().BeOfType<OkObjectResult>().Subject;
        ok.StatusCode.Should().Be(200);

        // The response is an anonymous object; verify key properties via dynamic.
        var value = ok.Value!;
        var type = value.GetType();

        type.GetProperty("userId")!.GetValue(value).Should().Be(TestUserId.ToString());
        type.GetProperty("email")!.GetValue(value).Should().Be(TestEmail);
        type.GetProperty("displayName")!.GetValue(value).Should().Be(TestDisplayName);
        type.GetProperty("planCode")!.GetValue(value).Should().Be("premium");
        type.GetProperty("maxIndicators")!.GetValue(value).Should().Be(10);
        type.GetProperty("maxBacktestsPerDay")!.GetValue(value).Should().Be(50);

        var roles = (string[])type.GetProperty("roles")!.GetValue(value)!;
        roles.Should().Contain("user");
    }

    [Fact]
    public async Task Me_Unauthenticated_Returns401()
    {
        // When no valid ClaimsPrincipal is set, AuthService.GetUserId throws
        // AuthException(401).  The controller does not catch AuthException
        // itself (it relies on middleware), so we expect the exception to
        // propagate.  In a real app, the [Authorize] attribute would
        // short-circuit and return 401 before the action is even invoked.
        //
        // For the unit test we verify that calling Me() without a valid
        // sub claim throws AuthException with status 401.

        var (controller, _) = CreateController(); // unauthenticated principal

        Func<Task> act = () => controller.Me(CancellationToken.None);

        var ex = await act.Should().ThrowAsync<AuthException>();
        ex.Which.StatusCode.Should().Be(401);
    }
}

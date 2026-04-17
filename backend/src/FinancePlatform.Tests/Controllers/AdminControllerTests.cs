using System;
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
using NpgsqlTypes;

namespace FinancePlatform.Tests.Controllers;

public sealed class AdminControllerTests
{
    private readonly Mock<PostgresAuthRepository> _repoMock;
    private readonly AdminController _sut;
    private static readonly NpgsqlDataSource TestDs = new NpgsqlDataSourceBuilder("Host=localhost;Database=test").Build();

    public AdminControllerTests()
    {
        _repoMock = new Mock<PostgresAuthRepository>(TestDs) { CallBase = false };
        _sut = new AdminController(_repoMock.Object, TestDs);

        // Set up an admin user
        SetAdminUser();
    }

    private void SetAdminUser()
    {
        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new Claim(ClaimTypes.Role, "admin")
        };
        var identity = new ClaimsIdentity(claims, "TestAuth");
        var principal = new ClaimsPrincipal(identity);

        _sut.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = principal }
        };
    }

    [Fact]
    public async Task GrantPremium_ExistingUser_ReturnsOk()
    {
        // Arrange
        var userId = Guid.NewGuid();
        var email = "user@example.com";
        var dbUser = new DbUser(
            userId, email, "hash", "TestUser",
            IsEmailVerified: true, Status: "active",
            FailedLoginAttempts: 0, LockedUntil: null, PasswordChangedAt: null);

        _repoMock
            .Setup(r => r.FindUserByEmailAsync(email, It.IsAny<CancellationToken>()))
            .ReturnsAsync(dbUser);

        _repoMock
            .Setup(r => r.UpsertSubscriptionAsync(
                userId, "premium", "active", "admin_grant", "admin",
                It.Is<string>(s => s.StartsWith("admin_grant_")),
                It.IsAny<CancellationToken>(),
                It.IsAny<DateTime?>(), It.IsAny<DateTime?>(), It.IsAny<DateTime?>()))
            .Returns(Task.CompletedTask);

        var request = new GrantPremiumRequest(email);

        // Act
        var result = await _sut.GrantPremium(request, CancellationToken.None);

        // Assert
        var ok = result.Should().BeOfType<OkObjectResult>().Subject;
        var value = ok.Value!;
        value.GetType().GetProperty("ok")!.GetValue(value).Should().Be(true);
        value.GetType().GetProperty("plan")!.GetValue(value).Should().Be("premium");
        value.GetType().GetProperty("userId")!.GetValue(value).Should().Be(userId);

        _repoMock.Verify(r => r.FindUserByEmailAsync(email, It.IsAny<CancellationToken>()), Times.Once);
        _repoMock.Verify(r => r.UpsertSubscriptionAsync(
            userId, "premium", "active", "admin_grant", "admin",
            It.IsAny<string>(), It.IsAny<CancellationToken>(),
            It.IsAny<DateTime?>(), It.IsAny<DateTime?>(), It.IsAny<DateTime?>()), Times.Once);
    }

    [Fact]
    public async Task GrantPremium_NonExistentUser_Returns404()
    {
        // Arrange
        _repoMock
            .Setup(r => r.FindUserByEmailAsync("nobody@example.com", It.IsAny<CancellationToken>()))
            .ReturnsAsync((DbUser?)null);

        var request = new GrantPremiumRequest("nobody@example.com");

        // Act
        var result = await _sut.GrantPremium(request, CancellationToken.None);

        // Assert
        var notFound = result.Should().BeOfType<NotFoundObjectResult>().Subject;
        notFound.Value!.GetType().GetProperty("error")!.GetValue(notFound.Value)
            .Should().Be("User with email 'nobody@example.com' not found.");

        _repoMock.Verify(r => r.UpsertSubscriptionAsync(
            It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<string>(),
            It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>(),
            It.IsAny<CancellationToken>(),
            It.IsAny<DateTime?>(), It.IsAny<DateTime?>(), It.IsAny<DateTime?>()), Times.Never);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public async Task GrantPremium_EmptyEmail_Returns400(string? email)
    {
        // Arrange
        var request = new GrantPremiumRequest(email!);

        // Act
        var result = await _sut.GrantPremium(request, CancellationToken.None);

        // Assert
        var bad = result.Should().BeOfType<BadRequestObjectResult>().Subject;
        bad.Value!.GetType().GetProperty("error")!.GetValue(bad.Value)
            .Should().Be("Email is required.");

        _repoMock.Verify(r => r.FindUserByEmailAsync(
            It.IsAny<string>(), It.IsAny<CancellationToken>()), Times.Never);
    }
}

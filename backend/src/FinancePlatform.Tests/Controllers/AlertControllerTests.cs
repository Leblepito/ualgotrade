using System;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using FinancePlatform.API.Auth;
using FinancePlatform.API.Controllers;
using FinancePlatform.API.Services;
using FinancePlatform.Domain.Models;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Moq;

namespace FinancePlatform.Tests.Controllers;

public class AlertControllerTests
{
    private static readonly Guid TestUserId = Guid.Parse("11111111-1111-1111-1111-111111111111");

    private static (AlertController controller, Mock<AlertRepository> repoMock, Mock<IPermissionService> permMock)
        CreateController()
    {
        var repoMock = new Mock<AlertRepository>(MockBehavior.Loose, new object[] { null! });
        var permMock = new Mock<IPermissionService>();
        var loggerMock = new Mock<ILogger<AlertController>>();

        // AlertBackgroundService is sealed and only used for fire-and-forget; pass null
        var controller = new AlertController(repoMock.Object, null!, permMock.Object, loggerMock.Object);

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, TestUserId.ToString()),
            new Claim("sub", TestUserId.ToString()),
        };
        var identity = new ClaimsIdentity(claims, "Test");
        var httpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) };
        controller.ControllerContext = new ControllerContext { HttpContext = httpContext };

        return (controller, repoMock, permMock);
    }

    [Fact]
    public async Task CreateAlert_WhenAtLimit_Returns429()
    {
        var (controller, repoMock, permMock) = CreateController();

        permMock.Setup(p => p.GetLimit(TestUserId, "alert:create"))
            .ReturnsAsync(3);
        repoMock.Setup(r => r.CountActiveAlertsAsync(TestUserId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(3);

        var request = new CreateAlertRequest
        {
            Symbol = "BTCUSDT",
            AlertType = "price_above",
            TargetPrice = 100_000m,
        };

        var result = await controller.CreateAlert(request, CancellationToken.None);

        var statusResult = result as ObjectResult;
        statusResult.Should().NotBeNull();
        statusResult!.StatusCode.Should().Be(429);
    }

    [Fact]
    public async Task CreateAlert_WhenBelowLimit_CreatesAlert()
    {
        var (controller, repoMock, permMock) = CreateController();

        permMock.Setup(p => p.GetLimit(TestUserId, "alert:create"))
            .ReturnsAsync(3);
        repoMock.Setup(r => r.CountActiveAlertsAsync(TestUserId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(1);
        repoMock.Setup(r => r.CreateAlertAsync(TestUserId, It.IsAny<CreateAlertRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Guid.NewGuid());

        var request = new CreateAlertRequest
        {
            Symbol = "BTCUSDT",
            AlertType = "price_above",
            TargetPrice = 100_000m,
        };

        var result = await controller.CreateAlert(request, CancellationToken.None);

        var okResult = result as OkObjectResult;
        okResult.Should().NotBeNull();
        okResult!.StatusCode.Should().Be(200);
    }
}

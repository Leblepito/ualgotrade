using System.Text.Json;
using FinancePlatform.API.Middleware;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Moq;

namespace FinancePlatform.Tests.Middleware;

public class ExceptionHandlerMiddlewareTests
{
    [Fact]
    public async Task ReturnsStructuredJsonOnException_Production()
    {
        var logger = new Mock<ILogger<ExceptionHandlerMiddleware>>();
        var env = new Mock<IHostEnvironment>();
        env.Setup(e => e.EnvironmentName).Returns("Production");

        var context = new DefaultHttpContext();
        context.Response.Body = new MemoryStream();

        var middleware = new ExceptionHandlerMiddleware(
            next: _ => throw new InvalidOperationException("Test error"),
            logger: logger.Object,
            env: env.Object);

        await middleware.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(500);
        context.Response.ContentType.Should().Be("application/json");

        context.Response.Body.Seek(0, SeekOrigin.Begin);
        var body = await new StreamReader(context.Response.Body).ReadToEndAsync();
        var json = JsonDocument.Parse(body);

        json.RootElement.GetProperty("error").GetString().Should().Be("An internal error occurred.");
        json.RootElement.TryGetProperty("traceId", out _).Should().BeTrue();
        json.RootElement.TryGetProperty("stackTrace", out _).Should().BeFalse();
    }

    [Fact]
    public async Task IncludesDetailsInDevelopment()
    {
        var logger = new Mock<ILogger<ExceptionHandlerMiddleware>>();
        var env = new Mock<IHostEnvironment>();
        env.Setup(e => e.EnvironmentName).Returns("Development");

        var context = new DefaultHttpContext();
        context.Response.Body = new MemoryStream();

        var middleware = new ExceptionHandlerMiddleware(
            next: _ => throw new InvalidOperationException("Detailed error"),
            logger: logger.Object,
            env: env.Object);

        await middleware.InvokeAsync(context);

        context.Response.Body.Seek(0, SeekOrigin.Begin);
        var body = await new StreamReader(context.Response.Body).ReadToEndAsync();
        var json = JsonDocument.Parse(body);

        json.RootElement.GetProperty("error").GetString().Should().Be("Detailed error");
        json.RootElement.TryGetProperty("stackTrace", out _).Should().BeTrue();
    }

    [Fact]
    public async Task PassesThroughOnNoException()
    {
        var logger = new Mock<ILogger<ExceptionHandlerMiddleware>>();
        var env = new Mock<IHostEnvironment>();
        env.Setup(e => e.EnvironmentName).Returns("Production");

        var context = new DefaultHttpContext();

        var middleware = new ExceptionHandlerMiddleware(
            next: _ => Task.CompletedTask,
            logger: logger.Object,
            env: env.Object);

        await middleware.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(200);
    }
}

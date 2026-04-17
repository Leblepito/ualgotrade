using System.Text.Json;
using FinancePlatform.API.Middleware;
using FluentAssertions;
using FluentValidation;
using FluentValidation.Results;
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
        var (context, middleware) = CreateMiddleware("Production",
            _ => throw new InvalidOperationException("Test error"));

        await middleware.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(500);
        context.Response.ContentType.Should().Be("application/json");

        var json = await ReadResponseJson(context);
        json.RootElement.GetProperty("code").GetString().Should().Be("INTERNAL_ERROR");
        json.RootElement.GetProperty("error").GetString().Should().Be("An internal error occurred.");
        json.RootElement.TryGetProperty("traceId", out _).Should().BeTrue();
        json.RootElement.TryGetProperty("stackTrace", out _).Should().BeFalse();
    }

    [Fact]
    public async Task IncludesDetailsInDevelopment()
    {
        var (context, middleware) = CreateMiddleware("Development",
            _ => throw new InvalidOperationException("Detailed error"));

        await middleware.InvokeAsync(context);

        var json = await ReadResponseJson(context);
        json.RootElement.GetProperty("code").GetString().Should().Be("INTERNAL_ERROR");
        json.RootElement.GetProperty("error").GetString().Should().Be("Detailed error");
        json.RootElement.TryGetProperty("stackTrace", out _).Should().BeTrue();
    }

    [Fact]
    public async Task PassesThroughOnNoException()
    {
        var (context, middleware) = CreateMiddleware("Production",
            _ => Task.CompletedTask);

        await middleware.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(200);
    }

    [Fact]
    public async Task ValidationException_Returns400WithFieldErrors()
    {
        var failures = new[]
        {
            new ValidationFailure("Email", "Email is required."),
            new ValidationFailure("Email", "Email must be valid."),
            new ValidationFailure("Password", "Password too short."),
        };

        var (context, middleware) = CreateMiddleware("Production",
            _ => throw new ValidationException(failures));

        await middleware.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(400);

        var json = await ReadResponseJson(context);
        json.RootElement.GetProperty("code").GetString().Should().Be("VALIDATION_ERROR");

        var errors = json.RootElement.GetProperty("errors");
        errors.GetProperty("Email").GetArrayLength().Should().Be(2);
        errors.GetProperty("Password").GetArrayLength().Should().Be(1);
    }

    [Fact]
    public async Task ArgumentException_Returns400()
    {
        var (context, middleware) = CreateMiddleware("Production",
            _ => throw new ArgumentException("Invalid plan code."));

        await middleware.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(400);

        var json = await ReadResponseJson(context);
        json.RootElement.GetProperty("code").GetString().Should().Be("BAD_REQUEST");
    }

    [Fact]
    public async Task UnauthorizedAccessException_Returns403()
    {
        var (context, middleware) = CreateMiddleware("Production",
            _ => throw new UnauthorizedAccessException());

        await middleware.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(403);

        var json = await ReadResponseJson(context);
        json.RootElement.GetProperty("code").GetString().Should().Be("FORBIDDEN");
    }

    [Fact]
    public async Task KeyNotFoundException_Returns404()
    {
        var (context, middleware) = CreateMiddleware("Production",
            _ => throw new KeyNotFoundException());

        await middleware.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(404);

        var json = await ReadResponseJson(context);
        json.RootElement.GetProperty("code").GetString().Should().Be("NOT_FOUND");
    }

    private static (DefaultHttpContext context, ExceptionHandlerMiddleware middleware) CreateMiddleware(
        string environment, RequestDelegate next)
    {
        var logger = new Mock<ILogger<ExceptionHandlerMiddleware>>();
        var env = new Mock<IHostEnvironment>();
        env.Setup(e => e.EnvironmentName).Returns(environment);

        var context = new DefaultHttpContext();
        context.Response.Body = new MemoryStream();

        var middleware = new ExceptionHandlerMiddleware(next, logger.Object, env.Object);
        return (context, middleware);
    }

    private static async Task<JsonDocument> ReadResponseJson(DefaultHttpContext context)
    {
        context.Response.Body.Seek(0, SeekOrigin.Begin);
        var body = await new StreamReader(context.Response.Body).ReadToEndAsync();
        return JsonDocument.Parse(body);
    }
}

using Xunit;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using FinancePlatform.API.Middleware;

namespace FinancePlatform.Tests.Middleware;

public class CsrfMiddlewareTests
{
    [Fact]
    public async Task Post_WithoutCsrfToken_Returns403()
    {
        var middleware = new CsrfMiddleware(_ => Task.CompletedTask);
        var context = new DefaultHttpContext();
        context.Request.Method = "POST";
        context.Request.Path = "/api/some-endpoint";
        context.Request.Headers["Cookie"] = "access_token=something";

        await middleware.InvokeAsync(context);

        context.Response.StatusCode.Should().Be(403);
    }

    [Fact]
    public async Task Get_WithoutCsrfToken_Passes()
    {
        var called = false;
        var middleware = new CsrfMiddleware(_ => { called = true; return Task.CompletedTask; });
        var context = new DefaultHttpContext();
        context.Request.Method = "GET";

        await middleware.InvokeAsync(context);

        called.Should().BeTrue();
    }

    [Fact]
    public async Task Post_WithMatchingCsrfToken_Passes()
    {
        var called = false;
        var middleware = new CsrfMiddleware(_ => { called = true; return Task.CompletedTask; });
        var context = new DefaultHttpContext();
        context.Request.Method = "POST";
        context.Request.Path = "/api/some-endpoint";
        context.Request.Headers["Cookie"] = "access_token=jwt; csrf_token=abc123";
        context.Request.Headers["X-CSRF-Token"] = "abc123";

        await middleware.InvokeAsync(context);

        called.Should().BeTrue();
    }
}

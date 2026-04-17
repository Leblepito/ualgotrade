using System.Diagnostics;
using System.Text.Json;
using FluentValidation;
using Sentry;

namespace FinancePlatform.API.Middleware;

public sealed class ExceptionHandlerMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionHandlerMiddleware> _logger;
    private readonly IHostEnvironment _env;

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public ExceptionHandlerMiddleware(RequestDelegate next, ILogger<ExceptionHandlerMiddleware> logger, IHostEnvironment env)
    {
        _next = next;
        _logger = logger;
        _env = env;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (ValidationException vex)
        {
            // FluentValidation errors → 400 with field-level details
            context.Response.StatusCode = 400;
            context.Response.ContentType = "application/json";

            var traceId = Activity.Current?.Id ?? context.TraceIdentifier;
            var errors = vex.Errors
                .GroupBy(e => e.PropertyName)
                .ToDictionary(
                    g => g.Key,
                    g => g.Select(e => e.ErrorMessage).ToArray());

            var response = new
            {
                code = "VALIDATION_ERROR",
                error = "One or more validation errors occurred.",
                errors,
                traceId
            };

            await context.Response.WriteAsync(JsonSerializer.Serialize(response, JsonOpts));
        }
        catch (ArgumentException aex)
        {
            context.Response.StatusCode = 400;
            context.Response.ContentType = "application/json";

            var traceId = Activity.Current?.Id ?? context.TraceIdentifier;
            var response = new
            {
                code = "BAD_REQUEST",
                error = aex.Message,
                traceId
            };

            await context.Response.WriteAsync(JsonSerializer.Serialize(response, JsonOpts));
        }
        catch (UnauthorizedAccessException)
        {
            context.Response.StatusCode = 403;
            context.Response.ContentType = "application/json";

            var traceId = Activity.Current?.Id ?? context.TraceIdentifier;
            var response = new
            {
                code = "FORBIDDEN",
                error = "You do not have permission to perform this action.",
                traceId
            };

            await context.Response.WriteAsync(JsonSerializer.Serialize(response, JsonOpts));
        }
        catch (KeyNotFoundException)
        {
            context.Response.StatusCode = 404;
            context.Response.ContentType = "application/json";

            var traceId = Activity.Current?.Id ?? context.TraceIdentifier;
            var response = new
            {
                code = "NOT_FOUND",
                error = "The requested resource was not found.",
                traceId
            };

            await context.Response.WriteAsync(JsonSerializer.Serialize(response, JsonOpts));
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled exception on {Method} {Path}", context.Request.Method, context.Request.Path);

            SentrySdk.ConfigureScope(scope =>
            {
                var userId = context.User.FindFirst("sub")?.Value;
                if (userId != null)
                {
                    scope.User = new SentryUser { Id = userId, Email = context.User.FindFirst("email")?.Value };
                }
                scope.SetTag("endpoint", context.Request.Path);
            });
            SentrySdk.CaptureException(ex);

            context.Response.StatusCode = 500;
            context.Response.ContentType = "application/json";

            var traceId = Activity.Current?.Id ?? context.TraceIdentifier;

            object response;
            if (_env.IsDevelopment())
            {
                response = new
                {
                    code = "INTERNAL_ERROR",
                    error = ex.Message,
                    traceId,
                    stackTrace = ex.StackTrace,
                    innerError = ex.InnerException?.Message
                };
            }
            else
            {
                response = new { code = "INTERNAL_ERROR", error = "An internal error occurred.", traceId };
            }

            await context.Response.WriteAsync(JsonSerializer.Serialize(response, JsonOpts));
        }
    }
}

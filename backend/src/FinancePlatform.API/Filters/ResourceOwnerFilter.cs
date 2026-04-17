using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Npgsql;
namespace FinancePlatform.API.Filters;

public class ResourceOwnerFilter : IAsyncActionFilter
{
    private readonly string _resourceType;
    private readonly string _tableName;
    private readonly string _idParam;
    private readonly NpgsqlDataSource _ds;

    public ResourceOwnerFilter(string resourceType, string tableName, string idParam, NpgsqlDataSource ds)
    {
        _resourceType = resourceType; _tableName = tableName; _idParam = idParam; _ds = ds;
    }

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var userId = context.HttpContext.User.FindFirst("sub")?.Value;
        if (userId == null) { context.Result = new UnauthorizedResult(); return; }
        if (context.HttpContext.User.IsInRole("admin")) { await next(); return; }
        if (!context.ActionArguments.TryGetValue(_idParam, out var idValue))
        { context.Result = new BadRequestResult(); return; }

        await using var cmd = _ds.CreateCommand($"SELECT user_id FROM {_tableName} WHERE id = @id");
        cmd.Parameters.AddWithValue("id", Guid.Parse(idValue!.ToString()!));
        var ownerId = await cmd.ExecuteScalarAsync();
        if (ownerId == null || ownerId.ToString() != userId) { context.Result = new ForbidResult(); return; }
        await next();
    }
}

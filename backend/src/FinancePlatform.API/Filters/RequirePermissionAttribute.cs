using FinancePlatform.API.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
namespace FinancePlatform.API.Filters;

public class RequirePermissionAttribute : TypeFilterAttribute
{
    public RequirePermissionAttribute(string permission) : base(typeof(RequirePermissionFilter))
    { Arguments = new object[] { permission }; }
}

public class RequirePermissionFilter : IAsyncActionFilter
{
    private readonly string _permission;
    private readonly IPermissionService _permissions;
    public RequirePermissionFilter(string permission, IPermissionService permissions)
    { _permission = permission; _permissions = permissions; }

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var userId = context.HttpContext.User.FindFirst("sub")?.Value;
        if (userId == null) { context.Result = new UnauthorizedResult(); return; }
        if (!await _permissions.HasPermission(Guid.Parse(userId), _permission))
        { context.Result = new ForbidResult(); return; }
        await next();
    }
}

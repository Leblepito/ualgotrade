using Microsoft.AspNetCore.Mvc;
namespace FinancePlatform.API.Filters;

public class ResourceOwnerAttribute : TypeFilterAttribute
{
    public ResourceOwnerAttribute(string resourceType, string tableName, string idParam = "id")
        : base(typeof(ResourceOwnerFilter))
    {
        Arguments = new object[] { resourceType, tableName, idParam };
    }
}

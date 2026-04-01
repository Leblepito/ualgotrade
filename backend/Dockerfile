# syntax=docker/dockerfile:1

FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

# Build context is backend/ (Railway Root Directory = backend/).
# Copy solution and project files to leverage Docker cache.
COPY ["FinancePlatform.sln", "."]
COPY ["src/FinancePlatform.API/FinancePlatform.API.csproj", "src/FinancePlatform.API/"]
COPY ["src/FinancePlatform.Application/FinancePlatform.Application.csproj", "src/FinancePlatform.Application/"]
COPY ["src/FinancePlatform.Domain/FinancePlatform.Domain.csproj", "src/FinancePlatform.Domain/"]
COPY ["src/FinancePlatform.Infrastructure/FinancePlatform.Infrastructure.csproj", "src/FinancePlatform.Infrastructure/"]

# Restore packages
RUN dotnet restore "FinancePlatform.sln"

# Copy the rest of the backend source code
COPY . .

# Build and Publish
WORKDIR "/src/src/FinancePlatform.API"
RUN dotnet build "FinancePlatform.API.csproj" -c Release -o /app/build
RUN dotnet publish "FinancePlatform.API.csproj" -c Release -o /app/publish /p:UseAppHost=false

# Final stage/image
FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS final

# Run as non-root user for security
RUN groupadd -r appuser && useradd -r -g appuser -s /sbin/nologin appuser
WORKDIR /app
COPY --from=build /app/publish .

# Copy database migration SQL files (optional — may not exist in all build contexts)
COPY --from=build /src/database/postgres/ /app/database/postgres/

RUN chown -R appuser:appuser /app
USER appuser

# Railway sets PORT dynamically; Program.cs reads it and calls UseUrls().
ENV ASPNETCORE_ENVIRONMENT=Production
ENV DOTNET_RUNNING_IN_CONTAINER=true
EXPOSE 8080

# Use exec form for proper signal handling. Console.WriteLine in Program.cs
# outputs [STARTUP] messages that appear in Railway logs for debugging.
ENTRYPOINT ["dotnet", "FinancePlatform.API.dll"]

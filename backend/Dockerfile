# syntax=docker/dockerfile:1

FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

# Build context is the REPO ROOT (not backend/).
# Copy solution and project files to leverage Docker cache.
COPY ["backend/FinancePlatform.sln", "."]
COPY ["backend/src/FinancePlatform.API/FinancePlatform.API.csproj", "src/FinancePlatform.API/"]
COPY ["backend/src/FinancePlatform.Application/FinancePlatform.Application.csproj", "src/FinancePlatform.Application/"]
COPY ["backend/src/FinancePlatform.Domain/FinancePlatform.Domain.csproj", "src/FinancePlatform.Domain/"]
COPY ["backend/src/FinancePlatform.Infrastructure/FinancePlatform.Infrastructure.csproj", "src/FinancePlatform.Infrastructure/"]

# Restore packages
RUN dotnet restore "FinancePlatform.sln"

# Copy the rest of the backend source code
COPY backend/ .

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

# Copy database migration SQL files into the image (if available)
# Note: These files are managed separately via init containers or migrations
# COPY database/postgres/ /app/database/postgres/

RUN chown -R appuser:appuser /app
USER appuser

# Railway sets PORT dynamically; Program.cs reads it. Default to 8080 for local dev.
ENV ASPNETCORE_URLS=http://+:${PORT:-8080}
EXPOSE 8080

ENTRYPOINT ["dotnet", "FinancePlatform.API.dll"]

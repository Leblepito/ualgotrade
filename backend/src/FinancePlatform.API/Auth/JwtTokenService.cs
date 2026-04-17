using System;
using System.Collections.Generic;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace FinancePlatform.API.Auth;

public sealed class JwtTokenService
{
    private readonly AuthOptions _options;
    private readonly SigningCredentials _creds;

    public JwtTokenService(IOptions<AuthOptions> options)
    {
        _options = options.Value;
        var keyBytes = Encoding.UTF8.GetBytes(_options.SigningKey ?? string.Empty);
        if (keyBytes.Length < 32)
        {
            throw new InvalidOperationException("Auth:SigningKey must be at least 32 bytes when UTF-8 encoded.");
        }
        var key = new SymmetricSecurityKey(keyBytes);
        _creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
    }

    public (string token, DateTimeOffset expiresAt) CreateAccessToken(
        Guid userId,
        string email,
        string? displayName,
        IReadOnlyList<string> roles,
        Guid? sessionId)
    {
        var now = DateTimeOffset.UtcNow;
        var expiresAt = now.AddMinutes(_options.AccessTokenMinutes);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, userId.ToString()),
            new(JwtRegisteredClaimNames.Email, email),
            new("display_name", displayName ?? string.Empty),
        };

        if (sessionId.HasValue)
        {
            claims.Add(new Claim("sid", sessionId.Value.ToString()));
        }

        foreach (var role in roles)
        {
            claims.Add(new Claim(ClaimTypes.Role, role));
        }

        var jwt = new JwtSecurityToken(
            issuer: _options.Issuer,
            audience: _options.Audience,
            claims: claims,
            notBefore: now.UtcDateTime,
            expires: expiresAt.UtcDateTime,
            signingCredentials: _creds);

        var token = new JwtSecurityTokenHandler().WriteToken(jwt);
        return (token, expiresAt);
    }

    public string GenerateTempToken(Guid userId)
    {
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, userId.ToString()),
            new Claim("purpose", "2fa")
        };
        var token = new JwtSecurityToken(
            issuer: _options.Issuer,
            audience: _options.Audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(5),
            signingCredentials: _creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public Guid? ValidateTempToken(string token)
    {
        try
        {
            var keyBytes = Encoding.UTF8.GetBytes(_options.SigningKey ?? "");
            var handler = new JwtSecurityTokenHandler();
            var principal = handler.ValidateToken(token, new TokenValidationParameters
            {
                ValidateIssuer = true, ValidIssuer = _options.Issuer,
                ValidateAudience = true, ValidAudience = _options.Audience,
                ValidateLifetime = true,
                IssuerSigningKey = new SymmetricSecurityKey(keyBytes),
            }, out _);
            var purpose = principal.FindFirst("purpose")?.Value;
            if (purpose != "2fa") return null;
            return Guid.Parse(principal.FindFirst(JwtRegisteredClaimNames.Sub)!.Value);
        }
        catch { return null; }
    }
}


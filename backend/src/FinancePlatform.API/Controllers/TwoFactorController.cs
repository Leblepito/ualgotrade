using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using FinancePlatform.API.Auth;
using FinancePlatform.Infrastructure.Security;

namespace FinancePlatform.API.Controllers;

[ApiController]
[Route("api/auth/2fa")]
[Authorize]
public class TwoFactorController : ControllerBase
{
    private readonly ITwoFactorService _twoFactor;
    private readonly IAuthRepository _repo;
    private readonly IEncryptionService _encryption;

    public TwoFactorController(ITwoFactorService twoFactor, IAuthRepository repo, IEncryptionService encryption)
    {
        _twoFactor = twoFactor;
        _repo = repo;
        _encryption = encryption;
    }

    [HttpGet("status")]
    public async Task<IActionResult> GetStatus(CancellationToken ct)
    {
        var userId = Guid.Parse(User.FindFirst("sub")!.Value);
        var (enabled, _) = await _repo.GetTwoFactorStatusAsync(userId, ct);
        return Ok(new { twoFactorEnabled = enabled });
    }

    [HttpPost("setup")]
    public async Task<IActionResult> Setup(CancellationToken ct)
    {
        var userId = Guid.Parse(User.FindFirst("sub")!.Value);
        var email = User.FindFirst("email")!.Value;
        var (enabled, _) = await _repo.GetTwoFactorStatusAsync(userId, ct);
        if (enabled) return BadRequest(new { error = "2FA is already enabled" });

        var result = _twoFactor.GenerateSetup(email);
        var encrypted = System.Text.Encoding.UTF8.GetBytes(_encryption.Encrypt(result.Secret));
        await _repo.SetTwoFactorSecretAsync(userId, encrypted, ct);

        return Ok(new { qrCodeUri = result.QrCodeUri, secret = result.Secret });
    }

    [HttpPost("verify-setup")]
    public async Task<IActionResult> VerifySetup([FromBody] TwoFactorCodeRequest request, CancellationToken ct)
    {
        var userId = Guid.Parse(User.FindFirst("sub")!.Value);
        var (enabled, encryptedSecret) = await _repo.GetTwoFactorStatusAsync(userId, ct);
        if (enabled) return BadRequest(new { error = "2FA is already enabled" });
        if (encryptedSecret == null) return BadRequest(new { error = "Call setup first" });

        var secret = _encryption.Decrypt(System.Text.Encoding.UTF8.GetString(encryptedSecret));
        if (!_twoFactor.ValidateTotp(secret, request.Code))
            return BadRequest(new { error = "Invalid code" });

        await _repo.EnableTwoFactorAsync(userId, ct);
        var backupCodes = _twoFactor.GenerateBackupCodes();
        var hashes = backupCodes.Select(c => _twoFactor.HashBackupCode(c));
        await _repo.SaveBackupCodesAsync(userId, hashes, ct);

        return Ok(new { backupCodes });
    }

    [HttpPost("disable")]
    public async Task<IActionResult> Disable([FromBody] TwoFactorCodeRequest request, CancellationToken ct)
    {
        var userId = Guid.Parse(User.FindFirst("sub")!.Value);
        var (enabled, encryptedSecret) = await _repo.GetTwoFactorStatusAsync(userId, ct);
        if (!enabled) return BadRequest(new { error = "2FA is not enabled" });

        var secret = _encryption.Decrypt(System.Text.Encoding.UTF8.GetString(encryptedSecret!));
        if (!_twoFactor.ValidateTotp(secret, request.Code))
            return BadRequest(new { error = "Invalid code" });

        await _repo.DisableTwoFactorAsync(userId, ct);
        return Ok(new { message = "2FA disabled" });
    }

    [HttpPost("regenerate-backup")]
    public async Task<IActionResult> RegenerateBackup([FromBody] TwoFactorCodeRequest request, CancellationToken ct)
    {
        var userId = Guid.Parse(User.FindFirst("sub")!.Value);
        var (enabled, encryptedSecret) = await _repo.GetTwoFactorStatusAsync(userId, ct);
        if (!enabled) return BadRequest(new { error = "2FA is not enabled" });

        var secret = _encryption.Decrypt(System.Text.Encoding.UTF8.GetString(encryptedSecret!));
        if (!_twoFactor.ValidateTotp(secret, request.Code))
            return BadRequest(new { error = "Invalid code" });

        var backupCodes = _twoFactor.GenerateBackupCodes();
        var hashes = backupCodes.Select(c => _twoFactor.HashBackupCode(c));
        await _repo.SaveBackupCodesAsync(userId, hashes, ct);

        return Ok(new { backupCodes });
    }
}

public record TwoFactorCodeRequest(string Code);

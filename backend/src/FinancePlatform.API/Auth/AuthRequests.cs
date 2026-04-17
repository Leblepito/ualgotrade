namespace FinancePlatform.API.Auth;

public sealed record SignUpRequest(string Email, string Password, string? DisplayName, string? PreferredLanguage);
public sealed record SignInRequest(string Email, string Password);
public sealed record RefreshRequest(string? RefreshToken);
public sealed record SignOutRequest(string? RefreshToken);
public sealed record VerifyEmailRequest(string? Token);
public sealed record ResendVerificationRequest(string? Email);
public sealed record ForgotPasswordRequest(string? Email);
public sealed record ResetPasswordRequest(string? Token, string? NewPassword);


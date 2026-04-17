using System.Reflection;
using FinancePlatform.API.Auth;
using FluentAssertions;
using Microsoft.AspNetCore.Http;

namespace FinancePlatform.Tests.Auth;

public class ValidatePasswordTests
{
    private static void InvokeValidatePassword(string password)
    {
        var method = typeof(AuthService).GetMethod("ValidatePassword", BindingFlags.NonPublic | BindingFlags.Static);
        method!.Invoke(null, new object[] { password });
    }

    [Theory]
    [InlineData("short1A!")]           // too short (< 12)
    [InlineData("")]                    // empty
    [InlineData("alllowercase1234!")]   // no uppercase
    [InlineData("ALLUPPERCASE1234!")]   // no lowercase
    [InlineData("NoDigitsHere!!!A")]    // no digit
    [InlineData("NoSymbol12345Aa")]     // no symbol
    public void InvalidPasswords_ThrowAuthException(string password)
    {
        var act = () => InvokeValidatePassword(password);

        act.Should().Throw<TargetInvocationException>()
            .WithInnerException<AuthException>()
            .Which.StatusCode.Should().Be(StatusCodes.Status400BadRequest);
    }

    [Theory]
    [InlineData("ValidPass123!")]
    [InlineData("MyStr0ng@Passw")]
    [InlineData("C0mpl3x!Passw0rd")]
    public void ValidPasswords_DoNotThrow(string password)
    {
        var act = () => InvokeValidatePassword(password);
        act.Should().NotThrow();
    }
}

using FinancePlatform.API.Auth;
using FinancePlatform.API.Validators;
using FluentAssertions;

namespace FinancePlatform.Tests.Validators;

public class SignUpRequestValidatorTests
{
    private readonly SignUpRequestValidator _validator = new();

    [Fact]
    public void ValidRequest_Passes()
    {
        var request = new SignUpRequest("user@example.com", "ValidPass123!", "John", "en");
        var result = _validator.Validate(request);
        result.IsValid.Should().BeTrue();
    }

    [Fact]
    public void InvalidEmail_Fails()
    {
        var request = new SignUpRequest("not-an-email", "ValidPass123!", null, null);
        var result = _validator.Validate(request);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "Email");
    }

    [Fact]
    public void EmptyEmail_Fails()
    {
        var request = new SignUpRequest("", "ValidPass123!", null, null);
        var result = _validator.Validate(request);
        result.IsValid.Should().BeFalse();
    }

    [Fact]
    public void ShortPassword_Fails()
    {
        var request = new SignUpRequest("a@b.com", "short", null, null);
        var result = _validator.Validate(request);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "Password");
    }

    [Fact]
    public void TooLongEmail_Fails()
    {
        var longEmail = new string('a', 252) + "@b.com"; // 258 chars, over 256 limit
        var request = new SignUpRequest(longEmail, "ValidPass123!", null, null);
        var result = _validator.Validate(request);
        result.IsValid.Should().BeFalse();
    }

    [Fact]
    public void InvalidLanguage_Fails()
    {
        var request = new SignUpRequest("a@b.com", "ValidPass123!", null, "fr");
        var result = _validator.Validate(request);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "PreferredLanguage");
    }

    [Fact]
    public void NullLanguage_Passes()
    {
        var request = new SignUpRequest("a@b.com", "ValidPass123!", null, null);
        var result = _validator.Validate(request);
        result.IsValid.Should().BeTrue();
    }

    [Fact]
    public void LongDisplayName_Fails()
    {
        var request = new SignUpRequest("a@b.com", "ValidPass123!", new string('x', 101), null);
        var result = _validator.Validate(request);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "DisplayName");
    }

    [Theory]
    [InlineData("nouppercase1!")] // no uppercase
    [InlineData("NOLOWERCASE1!")] // no lowercase
    [InlineData("NoDigitsHere!!")] // no digit
    [InlineData("NoSymbol12345a")] // no symbol
    public void PasswordMissingComplexity_Fails(string password)
    {
        var request = new SignUpRequest("a@b.com", password, null, null);
        var result = _validator.Validate(request);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "Password");
    }

    [Theory]
    [InlineData("th")]
    [InlineData("ar")]
    [InlineData("ru")]
    [InlineData("zh")]
    public void SupportedLanguage_Passes(string lang)
    {
        var request = new SignUpRequest("a@b.com", "ValidPass123!", null, lang);
        var result = _validator.Validate(request);
        result.IsValid.Should().BeTrue();
    }
}

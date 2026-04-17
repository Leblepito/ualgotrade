using System.Reflection;
using FinancePlatform.Domain.Models;
using FluentAssertions;

namespace FinancePlatform.Tests.Services;

public class AlertBackgroundServiceTests
{
    private static (bool buy, bool sell) InvokeEvaluateElliottSwing(List<Candle> candles)
    {
        var method = typeof(API.Services.AlertBackgroundService)
            .GetMethod("EvaluateElliottSwing", BindingFlags.NonPublic | BindingFlags.Static)!;

        return ((bool, bool))method.Invoke(null, new object[] { candles })!;
    }

    /// <summary>
    /// Build candles where 5-point swing detection produces alternating
    /// High-Low-High-Low-Low pattern with descending lows/highs (bearish impulse → buy signal).
    /// </summary>
    [Fact]
    public void EvaluateElliottSwing_WithValidSwings_ReturnsPattern()
    {
        // We need >= 60 candles and at least 5 swing points detected.
        // A swing high at index i requires c[i].High > neighbours +-2.
        // A swing low  at index i requires c[i].Low  < neighbours +-2.
        //
        // Strategy: build 70 flat candles then inject 5 swing points
        // that form a bearish impulse (buy signal):
        //   relevant[1]=High, relevant[2]=Low, relevant[3]=High, relevant[4]=Low (last)
        //   with relevant[4].Price < relevant[2].Price and relevant[3].Price < relevant[1].Price
        var candles = new List<Candle>();
        for (int i = 0; i < 70; i++)
        {
            candles.Add(new Candle
            {
                Timestamp = i * 60000L,
                Open = 100m,
                High = 101m,
                Low = 99m,
                Close = 100m,
                Volume = 1000m,
            });
        }

        // Inject swing points to form a sell signal (ascending highs and ascending lows).
        // We need last 5 swings = [H, L, H, L, H] where H[4]>H[2] and L[3]>L[1].

        // Swing 1 (Low) at index 10
        candles[10] = new Candle { Timestamp = 10 * 60000L, Open = 100, High = 101, Low = 85m, Close = 100, Volume = 1000 };

        // Swing 2 (High) at index 20
        candles[20] = new Candle { Timestamp = 20 * 60000L, Open = 100, High = 115m, Low = 99, Close = 100, Volume = 1000 };

        // Swing 3 (Low) at index 30
        candles[30] = new Candle { Timestamp = 30 * 60000L, Open = 100, High = 101, Low = 88m, Close = 100, Volume = 1000 };

        // Swing 4 (High) at index 40
        candles[40] = new Candle { Timestamp = 40 * 60000L, Open = 100, High = 120m, Low = 99, Close = 100, Volume = 1000 };

        // Swing 5 (Low) at index 50 — higher than swing 3 low
        candles[50] = new Candle { Timestamp = 50 * 60000L, Open = 100, High = 101, Low = 90m, Close = 100, Volume = 1000 };

        // Swing 6 (High) at index 60 — higher than swing 4 high → sell signal
        candles[60] = new Candle { Timestamp = 60 * 60000L, Open = 100, High = 125m, Low = 99, Close = 100, Volume = 1000 };

        // Extend to 70 to have room (index 60 needs +2 neighbours = indices 61,62 exist)
        // We have indices 0..69, so 61 and 62 exist — good.

        // Last 5 swings should be: Low(10), High(20), Low(30), High(40), Low(50), High(60)
        // TakeLast(5) = High(20), Low(30), High(40), Low(50), High(60)
        // relevant[0]=High(20), [1]=Low(30), [2]=High(40), [3]=Low(50), [4]=High(60)
        // Sell condition: [4].Type==High ✓, [3].Type==Low ✓, [2].Type==High ✓, [1].Type==Low ✓
        //   [4].Price(125) > [2].Price(120) ✓, [3].Price(90) > [1].Price(88) ✓ → sell=true

        var (buy, sell) = InvokeEvaluateElliottSwing(candles);

        sell.Should().BeTrue("ascending highs and lows form a bullish impulse top → sell signal");
    }

    [Fact]
    public void EvaluateElliottSwing_InsufficientData_ReturnsNull()
    {
        // Less than 60 candles → should return (false, false)
        var candles = new List<Candle>();
        for (int i = 0; i < 30; i++)
        {
            candles.Add(new Candle
            {
                Timestamp = i * 60000L,
                Open = 100m,
                High = 110m,
                Low = 90m,
                Close = 100m,
                Volume = 1000m,
            });
        }

        var (buy, sell) = InvokeEvaluateElliottSwing(candles);

        buy.Should().BeFalse();
        sell.Should().BeFalse();
    }
}

"use client";

const CANDLES = [
  { o: 48200, h: 49100, l: 47800, c: 48900 },
  { o: 48900, h: 49500, l: 48400, c: 48600 },
  { o: 48600, h: 49800, l: 48100, c: 49700 },
  { o: 49700, h: 50200, l: 49000, c: 49200 },
  { o: 49200, h: 49900, l: 48500, c: 49800 },
  { o: 49800, h: 51000, l: 49300, c: 50800 },
  { o: 50800, h: 51500, l: 50100, c: 50400 },
  { o: 50400, h: 50900, l: 49600, c: 49800 },
  { o: 49800, h: 50500, l: 49200, c: 50300 },
  { o: 50300, h: 51200, l: 49800, c: 51000 },
];

export default function VolatilityChart() {
  const allPrices = CANDLES.flatMap((c) => [c.h, c.l]);
  const minPrice = Math.min(...allPrices);
  const maxPrice = Math.max(...allPrices);
  const range = maxPrice - minPrice || 1;

  const atrs = CANDLES.map((c) => c.h - c.l);
  const avgAtr = atrs.reduce((a, b) => a + b, 0) / atrs.length;

  function priceToY(price: number): number {
    return 100 - ((price - minPrice) / range) * 100;
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4">
        <div className="relative h-48 flex items-end gap-1">
          {CANDLES.map((candle, i) => {
            const isGreen = candle.c >= candle.o;
            const bodyTop = priceToY(Math.max(candle.o, candle.c));
            const bodyBottom = priceToY(Math.min(candle.o, candle.c));
            const wickTop = priceToY(candle.h);
            const wickBottom = priceToY(candle.l);

            return (
              <div key={i} className="flex-1 relative h-full">
                {/* Wick */}
                <div
                  className={`absolute left-1/2 w-px -translate-x-1/2 ${isGreen ? "bg-[#00ff88]/50" : "bg-[#ff3366]/50"}`}
                  style={{ top: `${wickTop}%`, bottom: `${100 - wickBottom}%` }}
                />
                {/* Body */}
                <div
                  className={`absolute left-1/2 -translate-x-1/2 w-3/4 rounded-sm ${
                    isGreen ? "bg-[#00ff88]" : "bg-[#ff3366]"
                  }`}
                  style={{ top: `${bodyTop}%`, bottom: `${100 - bodyBottom}%`, minHeight: "2px" }}
                />
                {/* ATR band (high to low) */}
                <div
                  className="absolute left-0 right-0 bg-[#00f0ff]/5 border-t border-b border-[#00f0ff]/10"
                  style={{
                    top: `${priceToY(candle.o + avgAtr / 2)}%`,
                    bottom: `${100 - priceToY(candle.o - avgAtr / 2)}%`,
                  }}
                />
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-between mt-3 text-xs text-slate-500">
          <span>10 candles</span>
          <span>ATR band shown in blue</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
          <div className="text-lg font-bold text-[#00f0ff]">${avgAtr.toFixed(0)}</div>
          <div className="text-[10px] text-slate-500">Avg True Range (ATR)</div>
        </div>
        <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-4 text-center">
          <div className="text-lg font-bold text-white">{((avgAtr / ((minPrice + maxPrice) / 2)) * 100).toFixed(2)}%</div>
          <div className="text-[10px] text-slate-500">ATR % of Price</div>
        </div>
      </div>
    </div>
  );
}

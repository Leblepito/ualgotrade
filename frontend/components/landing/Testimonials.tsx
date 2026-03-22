"use client";
import { useI18n } from "@/lib/i18n/context";

const testimonials = [
  {
    quote: "The AI consensus signals changed how I trade. 5 agents analyzing together > any single indicator.",
    name: "Marcus T.",
    role: "Day Trader",
    location: "London",
    result: "+32% portfolio in 3 months",
    initials: "MT",
    gradient: "from-cyan-500 to-blue-500",
  },
  {
    quote: "Backtest sonuçları gerçekçi. Slippage ve komisyon dahil, gerçek trading'e en yakın simülasyon.",
    name: "Ayşe K.",
    role: "Algo Trader",
    location: "Istanbul",
    result: "200+ strategies backtested",
    initials: "AK",
    gradient: "from-emerald-500 to-teal-500",
  },
  {
    quote: "\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E21\u0E37\u0E2D\u0E01\u0E32\u0E23\u0E28\u0E36\u0E01\u0E29\u0E32\u0E0A\u0E48\u0E27\u0E22\u0E43\u0E2B\u0E49\u0E09\u0E31\u0E19\u0E40\u0E02\u0E49\u0E32\u0E43\u0E08 Elliott Wave \u0E44\u0E14\u0E49\u0E14\u0E35\u0E02\u0E36\u0E49\u0E19\u0E21\u0E32\u0E01",
    name: "Somchai P.",
    role: "Swing Trader",
    location: "Bangkok",
    result: "Academy graduate, now Pro user",
    initials: "SP",
    gradient: "from-purple-500 to-pink-500",
  },
];

export function Testimonials() {
  const { t } = useI18n();
  return (
    <section className="py-20 px-4">
      <div className="mx-auto max-w-6xl">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-white mb-3">
            {t("testimonials_title")}
          </h2>
          <p className="text-slate-400">
            <span className="text-[#00f0ff] font-semibold">500+</span>{" "}
            {t("testimonials_subtitle")}
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials.map((item) => (
            <div
              key={item.name}
              className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-6 flex flex-col"
            >
              <span className="text-[#00f0ff] text-4xl font-serif mb-4" aria-hidden="true">&ldquo;</span>
              <p className="text-slate-300 text-sm leading-relaxed flex-1 mb-6">
                {item.quote}
              </p>
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-full bg-gradient-to-br ${item.gradient} flex items-center justify-center text-white text-sm font-bold`}
                >
                  {item.initials}
                </div>
                <div>
                  <p className="text-white text-sm font-medium">{item.name}</p>
                  <p className="text-slate-500 text-xs">
                    {item.role}, {item.location}
                  </p>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-white/[0.06]">
                <p className="text-[#00ff88] text-sm font-medium">{item.result}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

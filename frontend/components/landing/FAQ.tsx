"use client";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/context";

const faqKeys = [
  { q: "faq_q1", a: "faq_a1" },
  { q: "faq_q2", a: "faq_a2" },
  { q: "faq_q3", a: "faq_a3" },
  { q: "faq_q4", a: "faq_a4" },
  { q: "faq_q5", a: "faq_a5" },
  { q: "faq_q6", a: "faq_a6" },
];

export function FAQ() {
  const { t } = useI18n();
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const faqs = faqKeys.map((k) => ({ question: t(k.q), answer: t(k.a) }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };

  const toggle = (i: number) => setOpenIndex(openIndex === i ? null : i);

  return (
    <section className="py-20 px-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="mx-auto max-w-3xl">
        <h2 className="text-3xl font-bold text-white text-center mb-12">
          {t("faq_title")}
        </h2>
        <div className="space-y-3" role="region" aria-label="FAQ">
          {faqs.map((faq, i) => (
            <div
              key={i}
              className="bg-white/[0.02] border border-white/[0.06] rounded-xl overflow-hidden"
            >
              <button
                onClick={() => toggle(i)}
                onKeyDown={(e) => {
                  const btns = document.querySelectorAll("[data-faq-btn]") as NodeListOf<HTMLElement>;
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    btns[i + 1]?.focus();
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    btns[i - 1]?.focus();
                  } else if (e.key === "Home") {
                    e.preventDefault();
                    btns[0]?.focus();
                  } else if (e.key === "End") {
                    e.preventDefault();
                    btns[btns.length - 1]?.focus();
                  }
                }}
                data-faq-btn
                aria-expanded={openIndex === i}
                className="w-full flex items-center justify-between p-5 text-left"
              >
                <span className="text-white font-medium text-sm pr-4">
                  {faq.question}
                </span>
                <svg
                  className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                    openIndex === i ? "rotate-180" : "rotate-0"
                  }`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              <div
                className={`overflow-hidden transition-all duration-200 ${
                  openIndex === i ? "max-h-96 pb-5" : "max-h-0"
                }`}
              >
                <p className="px-5 text-slate-400 text-sm leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

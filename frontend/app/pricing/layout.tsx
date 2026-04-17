import type { Metadata } from "next";
import { getSiteUrl } from "@/lib/site";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
    title: "Pricing",
    alternates: { canonical: "/pricing" },
    description: "Choose a plan to unlock Pro indicators, unblur aggregated funding rate, and access backtests.",
};

const pricingJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: "u2Algo AI Trading Platform",
    description: "AI-powered crypto analysis with 5 agents, consensus voting, and real-time signals.",
    brand: { "@type": "Brand", name: "u2Algo" },
    offers: [
        { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD", description: "Basic indicators + S/R levels" },
        { "@type": "Offer", name: "Pro", price: "39.99", priceCurrency: "USD", billingIncrement: "P1M", description: "Order Block, Elliott Wave, 20 backtests/day" },
        { "@type": "Offer", name: "Premium", price: "59.99", priceCurrency: "USD", billingIncrement: "P1M", description: "All Pro + 50 backtests/day + bot trading" },
    ],
};

const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "Pricing", item: `${siteUrl}/pricing` },
    ],
};

const softwareJsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "u2Algo",
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web",
    url: siteUrl,
    offers: [
        { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
        { "@type": "Offer", name: "Pro", price: "39.99", priceCurrency: "USD", billingIncrement: "P1M" },
        { "@type": "Offer", name: "Premium", price: "59.99", priceCurrency: "USD", billingIncrement: "P1M" },
    ],
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(pricingJsonLd) }} />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareJsonLd) }} />
            {children}
        </>
    );
}

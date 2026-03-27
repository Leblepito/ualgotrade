import type { Metadata } from "next";
import "katex/dist/katex.min.css";
import DailyChallenge from "@/components/education/DailyChallenge";
import EducationNav from "@/components/education/EducationNav";
import { getSiteUrl } from "@/lib/site";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
    title: "Education Hub | U2Algo",
    description: "Learn trading through age-appropriate lessons, games, and AI mentoring. Not gambling — real skills.",
};

const educationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: "u2Algo Trading Education Hub",
    description: "Learn crypto trading through interactive lessons, 7 games, and AI-powered tutoring. Ages 7+ to adult.",
    provider: { "@type": "Organization", name: "u2Algo", url: siteUrl },
    educationalLevel: "Beginner to Advanced",
    isAccessibleForFree: true,
    inLanguage: ["en", "tr", "th", "ar", "ru", "zh"],
    hasCourseInstance: [
        { "@type": "CourseInstance", name: "Kids Track (7-12)", courseMode: "online" },
        { "@type": "CourseInstance", name: "Teens Track (13-17)", courseMode: "online" },
        { "@type": "CourseInstance", name: "Adults Track (18+)", courseMode: "online" },
    ],
};

const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "Education", item: `${siteUrl}/education` },
    ],
};

export default function EducationLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(educationJsonLd) }} />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
            <DailyChallenge />
            <EducationNav />
            {children}
        </>
    );
}

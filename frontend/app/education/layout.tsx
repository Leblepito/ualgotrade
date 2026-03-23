import type { Metadata } from "next";
import "katex/dist/katex.min.css";
import DailyChallenge from "@/components/education/DailyChallenge";
import EducationNav from "@/components/education/EducationNav";

export const metadata: Metadata = {
    title: "Education Hub | U2Algo",
    description: "Learn trading through age-appropriate lessons, games, and AI mentoring. Not gambling — real skills.",
};

const educationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: "u2Algo Trading Education Hub",
    description: "Learn crypto trading through interactive lessons, 7 games, and AI-powered tutoring. Ages 7+ to adult.",
    provider: { "@type": "Organization", name: "u2Algo", url: "https://u2algo.com" },
    isAccessibleForFree: true,
    hasCourseInstance: [
        { "@type": "CourseInstance", name: "Kids Track (7-12)", courseMode: "online" },
        { "@type": "CourseInstance", name: "Teens Track (13-17)", courseMode: "online" },
        { "@type": "CourseInstance", name: "Adults Track (18+)", courseMode: "online" },
    ],
};

export default function EducationLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(educationJsonLd) }} />
            <DailyChallenge />
            <EducationNav />
            {children}
        </>
    );
}

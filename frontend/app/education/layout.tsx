import type { Metadata } from "next";
import "katex/dist/katex.min.css";
import DailyChallenge from "@/components/education/DailyChallenge";
import EducationNav from "@/components/education/EducationNav";

export const metadata: Metadata = {
    title: "Education Hub | U2Algo",
    description: "Learn trading through age-appropriate lessons, games, and AI mentoring. Not gambling — real skills.",
};

export default function EducationLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <DailyChallenge />
            <EducationNav />
            {children}
        </>
    );
}

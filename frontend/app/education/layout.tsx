import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Education Hub | U2Algo",
    description: "Learn trading through age-appropriate lessons, games, and AI mentoring. Not gambling — real skills.",
};

export default function EducationLayout({ children }: { children: React.ReactNode }) {
    return children;
}

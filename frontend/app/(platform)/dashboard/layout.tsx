import { Navbar } from "@/components/layout/Navbar";
import Breadcrumbs from "@/components/layout/Breadcrumbs";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-[1600px] mx-auto px-4 py-6">
        <Breadcrumbs />
        {children}
      </main>
    </div>
  );
}

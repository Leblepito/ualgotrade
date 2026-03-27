"use client";

import Link from "next/link";
import { Clock, ArrowRight } from "lucide-react";
import { ScrollReveal } from "@/components/shared/ScrollReveal";

interface BlogPostCardProps {
  title: string;
  excerpt: string;
  category: string;
  categoryColor: string;
  readTime: number;
  author: string;
  authorAvatar: string;
  date: string;
  href: string;
  thumbnailGradient?: string;
}

const MOCK_POSTS: BlogPostCardProps[] = [
  {
    title: "Understanding Elliott Wave Theory in Crypto Markets",
    excerpt: "A practical guide to counting waves and identifying high-probability setups in volatile cryptocurrency markets.",
    category: "Education",
    categoryColor: "#a855f7",
    readTime: 8,
    author: "Dr. Wave",
    authorAvatar: "🌊",
    date: "2026-03-24",
    href: "/blog/elliott-wave-crypto",
    thumbnailGradient: "linear-gradient(135deg, #a855f720, #00f0ff15)",
  },
  {
    title: "How AI Multi-Agent Consensus Improves Signal Accuracy",
    excerpt: "Why 5 AI agents voting on every signal produces better results than any single algorithm. Data from 10,000+ trades.",
    category: "AI & Trading",
    categoryColor: "#00f0ff",
    readTime: 6,
    author: "u2Algo Team",
    authorAvatar: "🤖",
    date: "2026-03-22",
    href: "/blog/ai-consensus-signals",
    thumbnailGradient: "linear-gradient(135deg, #00f0ff20, #0080ff15)",
  },
  {
    title: "Risk Management: The 2% Rule That Saves Accounts",
    excerpt: "Position sizing, stop-loss placement, and the math behind never risking more than 2% per trade.",
    category: "Risk Management",
    categoryColor: "#ffaa00",
    readTime: 5,
    author: "RiskSentinel",
    authorAvatar: "🛡️",
    date: "2026-03-20",
    href: "/blog/2-percent-risk-rule",
    thumbnailGradient: "linear-gradient(135deg, #ffaa0020, #ff336615)",
  },
];

function PostCard({ post, index }: { post: BlogPostCardProps; index: number }) {
  const formattedDate = new Date(post.date).toLocaleDateString("en-US", { month: "short", day: "numeric" });

  return (
    <ScrollReveal delay={index * 100}>
      <Link href={post.href} className="block group">
        <article className="rounded-xl border border-white/[0.06] bg-white/[0.03] overflow-hidden transition-all duration-300 hover:border-white/[0.14] hover:-translate-y-1 hover:shadow-xl hover:shadow-black/20 h-full flex flex-col">
          {/* Thumbnail */}
          <div className="relative h-40 overflow-hidden" style={{ background: post.thumbnailGradient || "linear-gradient(135deg, #ffffff08, #ffffff04)" }}>
            <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)", backgroundSize: "32px 32px" }} />
            {/* Category badge */}
            <div className="absolute top-3 left-3 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider" style={{ backgroundColor: `${post.categoryColor}18`, color: post.categoryColor, border: `1px solid ${post.categoryColor}25` }}>
              {post.category}
            </div>
            {/* Hover arrow */}
            <div className="absolute bottom-3 right-3 w-8 h-8 rounded-lg bg-white/[0.06] border border-white/[0.08] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
              <ArrowRight className="w-4 h-4 text-white/60" />
            </div>
          </div>

          {/* Content */}
          <div className="p-4 flex-1 flex flex-col">
            <h3 className="text-sm font-bold text-white group-hover:text-[#00f0ff] transition-colors duration-300 mb-2 line-clamp-2">
              {post.title}
            </h3>
            <p className="text-[12px] text-slate-400 leading-relaxed mb-3 line-clamp-2 flex-1">
              {post.excerpt}
            </p>

            {/* Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-white/[0.04]">
              <div className="flex items-center gap-2">
                <span className="text-sm">{post.authorAvatar}</span>
                <span className="text-[11px] text-slate-500">{post.author}</span>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-slate-400">
                <span>{formattedDate}</span>
                <span className="w-px h-3 bg-white/[0.08]" />
                <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{post.readTime} min</span>
              </div>
            </div>
          </div>
        </article>
      </Link>
    </ScrollReveal>
  );
}

export function BlogPostCards() {
  return (
    <section className="py-24 px-4">
      <div className="max-w-6xl mx-auto">
        <ScrollReveal>
          <div className="flex items-end justify-between mb-10">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-bold bg-white/[0.04] text-white/40 border border-white/[0.06] mb-4 uppercase tracking-[0.2em]">
                Blog
              </div>
              <h2 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight">
                Latest from the <span className="text-[#00f0ff]">Trading Desk</span>
              </h2>
            </div>
            <Link href="/blog" className="hidden sm:flex items-center gap-1.5 text-xs text-[#00f0ff]/60 hover:text-[#00f0ff] transition-colors font-semibold">
              View all posts <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {MOCK_POSTS.map((post, i) => (
            <PostCard key={i} post={post} index={i} />
          ))}
        </div>

        <div className="sm:hidden mt-6 text-center">
          <Link href="/blog" className="text-xs text-[#00f0ff]/60 hover:text-[#00f0ff] font-semibold">View all posts →</Link>
        </div>
      </div>
    </section>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock, ArrowRight, Search } from "lucide-react";
import { getAllPosts, getFeaturedPost, CATEGORIES, type BlogPost } from "@/lib/blog-data";
import { PexelsImage } from "@/components/shared/PexelsImage";

function FeaturedCard({ post }: { post: BlogPost }) {
  return (
    <Link href={`/blog/${post.slug}`} className="block group">
      <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] overflow-hidden hover:border-white/[0.14] transition-all duration-300">
        <PexelsImage
          query={post.imageQuery}
          alt={post.title}
          className="h-48 sm:h-64"
          aspect="landscape"
          fallbackGradient={post.imageGradient}
          sizes="(max-width: 1024px) 100vw, 60vw"
        />
        <div className="p-6">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20">{post.category}</span>
            <span className="text-[10px] text-slate-600 flex items-center gap-1"><Clock className="w-3 h-3" />{post.readTime} min</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-display font-bold text-white group-hover:text-[#00f0ff] transition-colors mb-2">{post.title}</h2>
          <p className="text-sm text-slate-400 leading-relaxed mb-4 line-clamp-2">{post.excerpt}</p>
          <div className="flex items-center gap-2">
            <span className="text-lg">{post.author.avatar}</span>
            <span className="text-xs text-slate-500">{post.author.name}</span>
            <span className="text-[10px] text-slate-600 ml-auto">{new Date(post.date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function PostCard({ post }: { post: BlogPost }) {
  return (
    <Link href={`/blog/${post.slug}`} className="block group">
      <article className="rounded-xl border border-white/[0.06] bg-white/[0.03] overflow-hidden hover:border-white/[0.14] hover:-translate-y-0.5 transition-all duration-200 h-full flex flex-col">
        <PexelsImage
          query={post.imageQuery}
          alt={post.title}
          className="h-32"
          aspect="landscape"
          fallbackGradient={post.imageGradient}
        />
        <div className="p-4 flex-1 flex flex-col">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-400">{post.category}</span>
            <span className="text-[9px] text-slate-600 flex items-center gap-1"><Clock className="w-2.5 h-2.5" />{post.readTime}m</span>
          </div>
          <h3 className="text-sm font-bold text-white group-hover:text-[#00f0ff] transition-colors mb-1.5 line-clamp-2">{post.title}</h3>
          <p className="text-[11px] text-slate-500 leading-relaxed mb-3 line-clamp-2 flex-1">{post.excerpt}</p>
          <div className="flex items-center gap-2 pt-2 border-t border-white/[0.04]">
            <span className="text-sm">{post.author.avatar}</span>
            <span className="text-[10px] text-slate-500">{post.author.name}</span>
            <span className="text-[9px] text-slate-600 ml-auto">{new Date(post.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
          </div>
        </div>
      </article>
    </Link>
  );
}

function Sidebar({ posts }: { posts: BlogPost[] }) {
  const [email, setEmail] = useState("");
  const popular = posts.slice(0, 4);

  return (
    <aside className="space-y-6">
      {/* Popular Posts */}
      <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-4">
        <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-3">Popular Posts</h3>
        <div className="space-y-3">
          {popular.map((p, i) => (
            <Link key={p.slug} href={`/blog/${p.slug}`} className="flex items-start gap-3 group">
              <span className="text-[10px] font-bold text-slate-600 tabular-nums mt-0.5">0{i + 1}</span>
              <div>
                <p className="text-xs font-semibold text-slate-300 group-hover:text-[#00f0ff] transition-colors line-clamp-2">{p.title}</p>
                <p className="text-[10px] text-slate-600 mt-0.5">{p.readTime} min read</p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Newsletter */}
      <div className="rounded-xl border border-[#00f0ff]/15 bg-[#00f0ff]/[0.03] p-4">
        <h3 className="text-xs font-bold text-[#00f0ff] uppercase tracking-wider mb-2">Newsletter</h3>
        <p className="text-[11px] text-slate-400 mb-3">Get trading insights weekly. No spam.</p>
        <form onSubmit={(e) => { e.preventDefault(); setEmail(""); }} className="space-y-2">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="your@email.com" className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00f0ff]/30" />
          <button type="submit" className="w-full rounded-lg bg-gradient-to-r from-[#00f0ff] to-[#0080ff] py-2 text-xs font-bold text-white">Subscribe</button>
        </form>
      </div>
    </aside>
  );
}

export function PageClient() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [page, setPage] = useState(1);
  const allPosts = getAllPosts();
  const featured = getFeaturedPost();
  const filtered = activeCategory === "All" ? allPosts : allPosts.filter(p => p.category === activeCategory);
  const nonFeatured = filtered.filter(p => !p.featured);
  const perPage = 6;
  const totalPages = Math.ceil(nonFeatured.length / perPage);
  const paginated = nonFeatured.slice((page - 1) * perPage, page * perPage);

  return (
    <div className="max-w-6xl mx-auto px-4 py-12">
      {/* Hero */}
      <div className="text-center mb-12">
        <h1 className="text-4xl sm:text-5xl font-display font-bold text-white/90 tracking-tight mb-3">
          Trading Insights & <span className="text-[#00f0ff]">Guides</span>
        </h1>
        <p className="text-sm text-slate-400">Learn from AI-powered analysis and expert traders</p>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap justify-center gap-2 mb-10">
        {CATEGORIES.map(cat => (
          <button key={cat} onClick={() => { setActiveCategory(cat); setPage(1); }} className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${activeCategory === cat ? "bg-[#00f0ff]/15 border border-[#00f0ff]/30 text-[#00f0ff]" : "border border-white/[0.06] bg-white/[0.02] text-slate-400 hover:text-white"}`}>
            {cat}
          </button>
        ))}
      </div>

      {/* Featured */}
      {featured && activeCategory === "All" && page === 1 && (
        <div className="mb-10">
          <FeaturedCard post={featured} />
        </div>
      )}

      {/* Grid + Sidebar */}
      <div className="grid lg:grid-cols-[1fr_280px] gap-8">
        <div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginated.map(post => (
              <PostCard key={post.slug} post={post} />
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-8">
              <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1} className="px-3 py-1.5 rounded-lg border border-white/[0.06] text-xs text-slate-400 hover:text-white disabled:opacity-30">Prev</button>
              {Array.from({ length: totalPages }).map((_, i) => (
                <button key={i} onClick={() => setPage(i + 1)} className={`w-8 h-8 rounded-lg text-xs font-semibold ${page === i + 1 ? "bg-[#00f0ff]/15 text-[#00f0ff] border border-[#00f0ff]/30" : "border border-white/[0.06] text-slate-500 hover:text-white"}`}>
                  {i + 1}
                </button>
              ))}
              <button onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages} className="px-3 py-1.5 rounded-lg border border-white/[0.06] text-xs text-slate-400 hover:text-white disabled:opacity-30">Next</button>
            </div>
          )}
        </div>

        <div className="hidden lg:block">
          <Sidebar posts={allPosts} />
        </div>
      </div>
    </div>
  );
}

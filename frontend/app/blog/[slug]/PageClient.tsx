"use client";

import Link from "next/link";
import { Clock, ArrowLeft, Twitter, Send, Copy, Check } from "lucide-react";
import { useState } from "react";
import { getPostBySlug, getRelatedPosts } from "@/lib/blog-data";
import { PexelsImage } from "@/components/shared/PexelsImage";
import { BreadcrumbJsonLd } from "@/components/seo/BreadcrumbJsonLd";
import { getSiteUrl } from "@/lib/site";

interface Props {
  slug: string;
}

export function PageClient({ slug }: Props) {
  const post = getPostBySlug(slug);
  const [copied, setCopied] = useState(false);

  if (!post) return null;

  const siteUrl = getSiteUrl();
  const related = getRelatedPosts(slug, 3);
  const formattedDate = new Date(post.date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const shareUrl = `${siteUrl}/blog/${slug}`;

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    image: `${siteUrl}/brand/og-default.png`,
    datePublished: post.date,
    dateModified: post.date,
    author: {
      "@type": "Organization",
      name: "u2Algo",
      url: siteUrl,
    },
    publisher: {
      "@type": "Organization",
      name: "u2Algo",
      url: siteUrl,
      logo: {
        "@type": "ImageObject",
        url: `${siteUrl}/brand/logo-mark.svg`,
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${siteUrl}/blog/${post.slug}`,
    },
  };

  function copyLink() {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-[11px] text-slate-500 mb-8">
        <Link href="/" className="hover:text-white transition-colors">Home</Link>
        <span>/</span>
        <Link href="/blog" className="hover:text-white transition-colors">Blog</Link>
        <span>/</span>
        <span className="text-slate-400 truncate max-w-[200px]">{post.title}</span>
      </nav>

      {/* Back */}
      <Link href="/blog" className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#00f0ff] mb-6 transition-colors">
        <ArrowLeft className="w-3 h-3" /> Back to Blog
      </Link>

      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4">
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#00f0ff]/10 text-[#00f0ff] border border-[#00f0ff]/20">{post.category}</span>
          <span className="text-[11px] text-slate-500 flex items-center gap-1"><Clock className="w-3 h-3" />{post.readTime} min read</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-display font-bold text-white/90 tracking-tight mb-4">{post.title}</h1>

        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/[0.06] border border-white/[0.08] flex items-center justify-center text-xl">{post.author.avatar}</div>
            <div>
              <div className="text-sm font-semibold text-white">{post.author.name}</div>
              <div className="text-[11px] text-slate-500">{formattedDate}</div>
            </div>
          </div>

          {/* Share buttons */}
          <div className="flex items-center gap-2">
            <a href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(post.title)}`} target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-lg border border-white/[0.06] bg-white/[0.03] flex items-center justify-center text-slate-500 hover:text-white hover:border-white/[0.14] transition-all">
              <Twitter className="w-3.5 h-3.5" />
            </a>
            <a href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(post.title)}`} target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-lg border border-white/[0.06] bg-white/[0.03] flex items-center justify-center text-slate-500 hover:text-white hover:border-white/[0.14] transition-all">
              <Send className="w-3.5 h-3.5" />
            </a>
            <button onClick={copyLink} className="w-8 h-8 rounded-lg border border-white/[0.06] bg-white/[0.03] flex items-center justify-center text-slate-500 hover:text-white hover:border-white/[0.14] transition-all">
              {copied ? <Check className="w-3.5 h-3.5 text-[#00ff88]" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Featured image */}
      <PexelsImage
        query={post.imageQuery}
        alt={post.title}
        className="h-48 sm:h-64 mb-10"
        aspect="landscape"
        fallbackGradient={post.imageGradient}
        sizes="(max-width: 768px) 100vw, 800px"
        priority
      />

      {/* Content */}
      <article className="prose prose-invert max-w-3xl mx-auto mb-16">
        {post.content.split("\n\n").map((paragraph, i) => {
          if (paragraph.startsWith("## ")) {
            return <h2 key={i} className="text-xl font-display font-bold text-white mt-8 mb-4">{paragraph.replace("## ", "")}</h2>;
          }
          if (paragraph.startsWith("**") && paragraph.endsWith("**")) {
            return <p key={i} className="text-sm text-white font-semibold mt-4 mb-2">{paragraph.replace(/\*\*/g, "")}</p>;
          }
          if (paragraph.startsWith("1. ") || paragraph.startsWith("- ")) {
            const items = paragraph.split("\n").filter(Boolean);
            return (
              <ul key={i} className="space-y-1.5 my-3">
                {items.map((item, j) => (
                  <li key={j} className="text-sm text-slate-300 leading-relaxed flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00f0ff]/40 mt-2 shrink-0" />
                    {item.replace(/^\d+\.\s|^-\s/, "")}
                  </li>
                ))}
              </ul>
            );
          }
          return <p key={i} className="text-sm text-slate-300 leading-relaxed mb-4">{paragraph}</p>;
        })}
      </article>

      {/* Author bio */}
      <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-5 flex items-start gap-4 mb-16 max-w-3xl mx-auto">
        <div className="w-12 h-12 rounded-full bg-white/[0.06] border border-white/[0.08] flex items-center justify-center text-2xl shrink-0">{post.author.avatar}</div>
        <div>
          <div className="text-sm font-bold text-white mb-1">Written by {post.author.name}</div>
          <p className="text-[12px] text-slate-400">{post.author.bio}</p>
        </div>
      </div>

      {/* Related posts */}
      {related.length > 0 && (
        <div className="max-w-3xl mx-auto">
          <h3 className="text-lg font-display font-bold text-white/90 mb-5">Related Posts</h3>
          <div className="grid sm:grid-cols-3 gap-4">
            {related.map(p => (
              <Link key={p.slug} href={`/blog/${p.slug}`} className="block group">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] overflow-hidden hover:border-white/[0.14] transition-all h-full">
                  <PexelsImage
                    query={p.imageQuery}
                    alt={p.title}
                    className="h-20"
                    aspect="landscape"
                    fallbackGradient={p.imageGradient}
                  />
                  <div className="p-3">
                    <p className="text-xs font-bold text-white group-hover:text-[#00f0ff] transition-colors line-clamp-2">{p.title}</p>
                    <p className="text-[10px] text-slate-500 mt-1">{p.readTime} min read</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Article JSON-LD structured data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />

      {/* Breadcrumb JSON-LD: Home → Blog → Post */}
      <BreadcrumbJsonLd items={[
        { name: "Home", url: siteUrl },
        { name: "Blog", url: `${siteUrl}/blog` },
        { name: post.title, url: `${siteUrl}/blog/${post.slug}` },
      ]} />
    </div>
  );
}

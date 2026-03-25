import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Script from "next/script";
import DOMPurify from "isomorphic-dompurify";
import { Playfair_Display } from "next/font/google";
import { Calendar, Clock, ChevronLeft, BookOpen, Zap } from "lucide-react";
import { getBlogPost, getBlogPosts } from "@/lib/blog";
import { SITE_NAME, getSiteUrl } from "@/lib/site";
import { ShareButtons } from "@/components/marketing/ShareButtons";

const playfair = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-serif-display",
  weight: ["400", "700"],
});

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const posts = await getBlogPosts();
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPost(slug);
  if (!post) return {};

  const siteUrl = getSiteUrl();

  return {
    title: `${post.title} | ${SITE_NAME}`,
    description: post.description,
    keywords: post.keywords,
    openGraph: {
      title: post.title,
      description: post.description,
      type: "article",
      publishedTime: post.date,
      authors: [post.author || "u2Algo Team"],
      url: `${siteUrl}/blog/${slug}`,
      images: [
        {
          url: `${siteUrl}/og-image.png`,
          width: 1200,
          height: 630,
          alt: post.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.description,
    },
    alternates: {
      canonical: `/blog/${slug}`,
    },
  };
}

/* ── Related posts — picks posts sharing tags ───────────────── */

async function getRelatedPosts(currentSlug: string, tags: string[], limit = 3) {
  const all = await getBlogPosts();
  return all
    .filter((p) => p.slug !== currentSlug)
    .map((p) => ({
      ...p,
      score: p.tags?.filter((t) => tags.includes(t)).length ?? 0,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  } catch {
    return dateStr;
  }
}

function estimateReadingTime(content: string): number {
  const words = content.split(/\s+/).length;
  return Math.max(1, Math.ceil(words / 200));
}

/* ── Table of Contents extraction ──────────────────────────── */

interface TocEntry {
  id: string;
  text: string;
  level: number;
}

function extractToc(html: string): TocEntry[] {
  const headingRegex = /<h([23])[^>]*>(.*?)<\/h[23]>/gi;
  const toc: TocEntry[] = [];
  let match;
  while ((match = headingRegex.exec(html)) !== null) {
    const level = parseInt(match[1]);
    const text = match[2].replace(/<[^>]+>/g, "").trim();
    const id = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    toc.push({ id, level, text });
  }
  return toc;
}

/* ── Inject anchor IDs into headings ───────────────────────── */

function addHeadingIds(html: string): string {
  return html.replace(/<h([23])>(.*?)<\/h[23]>/gi, (_match, level, content) => {
    const text = content.replace(/<[^>]+>/g, "").trim();
    const id = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return `<h${level} id="${id}">${content}</h${level}>`;
  });
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getBlogPost(slug);

  if (!post) {
    notFound();
  }

  const siteUrl = getSiteUrl();
  const readingTime = estimateReadingTime(post.rawContent);
  const toc = extractToc(post.htmlContent);
  const processedHtml = DOMPurify.sanitize(addHeadingIds(post.htmlContent), {
    ADD_ATTR: ["id"],
  });
  const relatedPosts = await getRelatedPosts(slug, post.tags ?? []);

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    dateModified: post.date,
    wordCount: post.rawContent.split(/\s+/).length,
    timeRequired: `PT${readingTime}M`,
    author: {
      "@type": "Person",
      name: post.author || "u2Algo Team",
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
      "@id": `${siteUrl}/blog/${slug}`,
    },
    keywords: post.keywords?.join(", "),
    articleSection: post.tags?.[0] || "Trading",
  };

  return (
    <main className={`min-h-screen ${playfair.variable}`} style={{ background: "#050510" }}>
      <Script
        id="article-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />

      <div className="max-w-7xl mx-auto px-4 py-12">

        {/* ── Breadcrumb ────────────────────────────────────────── */}
        <nav className="flex items-center gap-2 text-sm text-white/30 mb-10" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-white/60 transition-colors">Home</Link>
          <span>/</span>
          <Link href="/blog" className="hover:text-white/60 transition-colors flex items-center gap-1">
            <BookOpen className="w-3.5 h-3.5" />
            Blog
          </Link>
          <span>/</span>
          <span className="text-white/50 truncate max-w-[200px]">{post.title}</span>
        </nav>

        <div className="flex gap-12 relative">

          {/* ── Main Content ──────────────────────────────────────── */}
          <div className="flex-1 min-w-0 max-w-3xl">

            {/* Article header */}
            <header className="mb-10">
              {/* Tags */}
              <div className="flex flex-wrap gap-2 mb-5">
                {post.tags?.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/20"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <h1 className="text-3xl md:text-4xl lg:text-[2.6rem] font-bold text-white/92 mb-5 leading-[1.15] tracking-tight" style={{ fontFamily: "var(--font-serif-display), serif" }}>
                {post.title}
              </h1>

              <p className="text-lg text-white/45 leading-relaxed mb-6">
                {post.description}
              </p>

              {/* Meta row */}
              <div className="flex flex-wrap items-center gap-5 text-sm text-white/35 pb-6 border-b border-white/[0.06]">
                {post.author && (
                  <span className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-gradient-to-br from-sky-500/30 to-violet-500/30 border border-white/[0.08] flex items-center justify-center text-xs font-bold text-sky-400">
                      {post.author[0]}
                    </span>
                    {post.author}
                  </span>
                )}
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {formatDate(post.date)}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {readingTime} min read
                </span>
              </div>

              {/* Share */}
              <div className="mt-5">
                <ShareButtons title={post.title} />
              </div>
            </header>

            {/* Article body */}
            <article
              className="prose prose-invert max-w-none
                prose-headings:font-bold prose-headings:tracking-tight prose-headings:text-white/88 prose-headings:[font-family:var(--font-serif-display),serif]
                prose-h2:text-2xl prose-h2:mt-10 prose-h2:mb-4 prose-h2:pb-2 prose-h2:border-b prose-h2:border-white/[0.06]
                prose-h3:text-xl prose-h3:mt-8 prose-h3:mb-3 prose-h3:text-white/80
                prose-p:text-white/50 prose-p:leading-[1.85] prose-p:text-[15.5px]
                prose-a:text-sky-400 prose-a:no-underline hover:prose-a:underline
                prose-strong:text-white/80 prose-strong:font-semibold
                prose-em:text-white/60
                prose-code:text-sky-300 prose-code:bg-sky-500/10 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-sm prose-code:font-mono prose-code:before:content-none prose-code:after:content-none
                prose-pre:bg-white/[0.04] prose-pre:border prose-pre:border-white/[0.08] prose-pre:rounded-xl
                prose-li:text-white/50 prose-li:text-[15px] prose-li:leading-relaxed
                prose-ul:my-4 prose-ol:my-4
                prose-blockquote:border-l-sky-500 prose-blockquote:text-white/40 prose-blockquote:bg-sky-500/[0.04] prose-blockquote:py-2 prose-blockquote:rounded-r-lg
              "
              dangerouslySetInnerHTML={{ __html: processedHtml }}
            />

            {/* Share footer */}
            <div className="mt-12 pt-8 border-t border-white/[0.06] flex items-center justify-between flex-wrap gap-4">
              <div>
                <p className="text-sm font-semibold text-white/60 mb-1">Found this helpful?</p>
                <p className="text-xs text-white/30">Share it with your trading community.</p>
              </div>
              <ShareButtons title={post.title} />
            </div>

            {/* ── Related Posts ──────────────────────────────────── */}
            {relatedPosts.length > 0 && (
              <section className="mt-14" aria-label="Related articles">
                <h2 className="text-xl font-bold text-white/80 mb-6 flex items-center gap-2">
                  <span className="w-1 h-5 rounded-full bg-gradient-to-b from-sky-400 to-violet-400" aria-hidden="true" />
                  Related Articles
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {relatedPosts.map((related) => (
                    <Link
                      key={related.slug}
                      href={`/blog/${related.slug}`}
                      className="group block rounded-xl border border-white/[0.06] bg-white/[0.02] p-5 hover:border-sky-500/30 transition-all duration-300"
                    >
                      <div className="flex flex-wrap gap-1 mb-3">
                        {related.tags?.slice(0, 1).map((tag) => (
                          <span key={tag} className="text-[10px] px-2 py-0.5 rounded bg-white/[0.04] text-white/35 border border-white/[0.05]">
                            {tag}
                          </span>
                        ))}
                      </div>
                      <h3 className="text-sm font-semibold text-white/70 leading-snug group-hover:text-white/90 transition-colors mb-2">
                        {related.title}
                      </h3>
                      <span className="text-xs text-sky-400/60 group-hover:text-sky-400 transition-colors">Read &rarr;</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {/* ── CTA ───────────────────────────────────────────── */}
            <div className="mt-14 p-8 rounded-2xl border border-sky-500/20 bg-gradient-to-br from-sky-500/[0.06] to-violet-500/[0.04] text-center">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500/20 to-violet-500/20 flex items-center justify-center mx-auto mb-4">
                <Zap className="w-5 h-5 text-sky-400" aria-hidden="true" />
              </div>
              <h3 className="text-xl font-bold text-white/88 mb-2">
                Ready to Trade Smarter?
              </h3>
              <p className="text-white/40 text-sm mb-6 max-w-sm mx-auto leading-relaxed">
                Put this knowledge to work. u2Algo&apos;s AI swarm detects the patterns automatically so you can focus on execution.
              </p>
              <div className="flex gap-3 justify-center flex-wrap">
                <Link
                  href="/auth/register"
                  className="px-6 py-2.5 bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-400 hover:to-indigo-400 text-white text-sm font-bold rounded-xl transition-all hover:scale-105"
                >
                  Start Free &rarr;
                </Link>
                <Link
                  href="/pricing"
                  className="px-6 py-2.5 border border-white/[0.1] text-white/60 hover:text-white/80 hover:border-white/[0.2] text-sm font-medium rounded-xl transition-all"
                >
                  View Pricing
                </Link>
              </div>
            </div>

            {/* Back link */}
            <div className="mt-10">
              <Link href="/blog" className="inline-flex items-center gap-2 text-sm text-white/30 hover:text-white/60 transition-colors">
                <ChevronLeft className="w-4 h-4" />
                Back to Blog
              </Link>
            </div>
          </div>

          {/* ── Sidebar: Table of Contents ────────────────────────── */}
          {toc.length > 0 && (
            <aside className="hidden lg:block w-64 shrink-0">
              <div className="sticky top-24">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-4">
                    Table of Contents
                  </p>
                  <nav className="space-y-1">
                    {toc.map((entry) => (
                      <a
                        key={entry.id}
                        href={`#${entry.id}`}
                        className={`block text-xs leading-relaxed py-1 transition-colors hover:text-sky-400 ${
                          entry.level === 2 ? "text-white/40 font-medium" : "text-white/25 pl-3"
                        }`}
                      >
                        {entry.text}
                      </a>
                    ))}
                  </nav>
                </div>

                {/* Author card */}
                {post.author && (
                  <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-5">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-sky-500/30 to-violet-500/30 border border-white/[0.08] flex items-center justify-center text-sm font-bold text-sky-400">
                        {post.author[0]}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-white/70">{post.author}</p>
                        <p className="text-[10px] text-white/30">u2Algo Team</p>
                      </div>
                    </div>
                    <p className="text-[11px] text-white/30 leading-relaxed">
                      AI-powered trading research and algorithmic strategy analysis.
                    </p>
                  </div>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>
    </main>
  );
}

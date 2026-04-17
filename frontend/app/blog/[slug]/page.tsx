import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllPosts, getPostBySlug } from "@/lib/mdx";
import { MDXRemote } from "next-mdx-remote/rsc";
import { tw } from "@/lib/design-tokens";
import { cn } from "@/lib/cn";

export async function generateStaticParams() {
  const posts = getAllPosts("en");
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug, "en");

  if (!post) return { title: "Post Not Found | u2Algo" };

  return {
    title: `${post.title} | u2Algo Blog`,
    description: post.description,
    alternates: {
      canonical: `/blog/${slug}`,
      languages: { en: `/blog/${slug}`, tr: `/blog/${slug}?lang=tr` },
    },
    openGraph: {
      title: post.title,
      description: post.description,
      type: "article",
      publishedTime: post.date,
      authors: [post.author],
      tags: post.tags,
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.description,
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPostBySlug(slug, "en");

  if (!post) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    author: {
      "@type": "Person",
      name: post.author,
    },
    publisher: {
      "@type": "Organization",
      name: "u2Algo",
      url: "https://u2algo.com",
    },
    mainEntityOfPage: `https://u2algo.com/blog/${slug}`,
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-500 mb-6">
        <Link href="/blog" className="hover:text-slate-300 transition-colors">Blog</Link>
        <span>/</span>
        <span className="text-slate-300 truncate">{post.title}</span>
      </div>

      {/* Header */}
      <header className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-white font-display mb-4 leading-tight">
          {post.title}
        </h1>
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span>{new Date(post.date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span>
          <span>·</span>
          <span>{post.readingTime} min read</span>
          <span>·</span>
          <span>by {post.author}</span>
        </div>
        {post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-4">
            {post.tags.map((tag) => (
              <span key={tag} className="text-[10px] px-2 py-0.5 rounded-full bg-[#00f0ff]/10 border border-[#00f0ff]/20 text-[#00f0ff]">
                {tag}
              </span>
            ))}
          </div>
        )}
      </header>

      {/* Article Content */}
      <article className={cn(
        "prose prose-invert prose-sm max-w-none",
        "prose-headings:font-display prose-headings:text-white",
        "prose-a:text-[#00f0ff] prose-a:no-underline hover:prose-a:underline",
        "prose-strong:text-white",
        "prose-code:text-[#00f0ff] prose-code:bg-white/[0.04] prose-code:px-1 prose-code:rounded",
        "prose-pre:bg-white/[0.03] prose-pre:border prose-pre:border-white/[0.06] prose-pre:rounded-xl",
        "prose-blockquote:border-[#00f0ff]/30 prose-blockquote:bg-[#00f0ff]/[0.03] prose-blockquote:rounded-r-xl",
        "prose-img:rounded-xl",
      )}>
        <MDXRemote source={post.content} />
      </article>

      {/* Bottom CTA */}
      <div className="mt-12 rounded-xl bg-gradient-to-r from-[#00f0ff]/10 to-[#0080ff]/10 border border-[#00f0ff]/20 p-6 text-center">
        <h3 className="text-lg font-bold text-white font-display mb-2">
          Ready to try this strategy?
        </h3>
        <p className="text-sm text-slate-400 mb-4">
          Describe your idea in plain English. AI codes, tests & deploys your trading bot.
        </p>
        <Link
          href="/strategies/new"
          className="inline-flex px-6 py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-[#00f0ff] to-[#0080ff] text-black hover:opacity-90 transition-all"
        >
          Create Your AI Bot — Free
        </Link>
      </div>

      {/* Back to blog */}
      <div className="mt-8 text-center">
        <Link href="/blog" className="text-xs text-slate-500 hover:text-[#00f0ff] transition-colors">
          &larr; Back to all articles
        </Link>
      </div>
    </div>
  );
}

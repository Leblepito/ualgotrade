import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Script from "next/script";
import { getBlogPost, getBlogPosts } from "@/lib/blog";
import { SITE_NAME, getSiteUrl } from "@/lib/site";
import { ShareButtons } from "@/components/marketing/ShareButtons";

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
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.description,
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getBlogPost(slug);

  if (!post) {
    notFound();
  }

  const siteUrl = getSiteUrl();
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.description,
    datePublished: post.date,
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
  };

  return (
    <main className="min-h-screen bg-background">
      <Script
        id="article-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <div className="container mx-auto px-4 py-16 max-w-3xl">
        {/* Breadcrumb */}
        <nav className="text-sm text-muted-foreground mb-8">
          <Link href="/" className="hover:text-primary">
            Home
          </Link>
          {" / "}
          <Link href="/blog" className="hover:text-primary">
            Blog
          </Link>
          {" / "}
          <span className="text-foreground">{post.title}</span>
        </nav>

        {/* Article Header */}
        <header className="mb-10">
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4">
            {post.tags?.map((tag) => (
              <span
                key={tag}
                className="bg-primary/10 text-primary px-2 py-0.5 rounded"
              >
                {tag}
              </span>
            ))}
            <span className="ml-auto">{post.date}</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4 leading-tight">
            {post.title}
          </h1>
          <p className="text-lg text-muted-foreground leading-relaxed">
            {post.description}
          </p>
          {post.author && (
            <p className="text-sm text-muted-foreground mt-4">
              By <span className="font-medium text-foreground">{post.author}</span>
            </p>
          )}
          <div className="mt-4">
            <ShareButtons title={post.title} />
          </div>
        </header>

        {/* Article Content */}
        <article
          className="prose prose-invert max-w-none prose-headings:text-foreground prose-p:text-muted-foreground prose-a:text-primary prose-strong:text-foreground prose-code:text-primary"
          dangerouslySetInnerHTML={{ __html: post.htmlContent }}
        />

        {/* CTA */}
        <div className="mt-16 p-8 border border-primary/30 rounded-xl bg-primary/5 text-center">
          <h3 className="text-xl font-bold text-foreground mb-2">
            Ready to Trade Smarter?
          </h3>
          <p className="text-muted-foreground mb-6">
            Join thousands of traders using AI-powered analysis on u2Algo.
          </p>
          <div className="flex gap-4 justify-center">
            <Link
              href="/auth/register"
              className="bg-primary text-primary-foreground px-6 py-2.5 rounded-lg font-medium hover:opacity-90 transition-opacity"
            >
              Start Free
            </Link>
            <Link
              href="/pricing"
              className="border border-border text-foreground px-6 py-2.5 rounded-lg font-medium hover:border-primary/50 transition-colors"
            >
              View Pricing
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

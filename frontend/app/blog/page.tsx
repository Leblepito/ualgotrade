import type { Metadata } from "next";
import Link from "next/link";
import { getBlogPosts } from "@/lib/blog";
import { SITE_NAME } from "@/lib/site";
import { SocialFollowCTA } from "@/components/marketing/SocialFollowCTA";

export const metadata: Metadata = {
  title: `Blog | ${SITE_NAME}`,
  description:
    "Crypto trading insights, Elliott Wave analysis, Smart Money Concepts tutorials, and algorithmic trading guides from the u2Algo team.",
  openGraph: {
    title: `Blog | ${SITE_NAME}`,
    description:
      "Crypto trading insights, Elliott Wave analysis, Smart Money Concepts tutorials, and algorithmic trading guides.",
    type: "website",
  },
};

export default async function BlogPage() {
  const posts = await getBlogPosts();

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-16 max-w-4xl">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-4xl font-bold text-foreground mb-4">
            Trading Insights & Guides
          </h1>
          <p className="text-lg text-muted-foreground">
            Expert analysis on Elliott Wave Theory, Smart Money Concepts, AI
            trading, and algorithmic strategies.
          </p>
        </div>

        {/* Social Follow CTA */}
        <SocialFollowCTA />

        {/* Posts Grid */}
        {posts.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">
            <p className="text-xl mb-2">Content coming soon.</p>
            <p className="text-sm">
              Our AI marketing team is generating the first articles.
            </p>
          </div>
        ) : (
          <div className="grid gap-8">
            {posts.map((post) => (
              <article
                key={post.slug}
                className="border border-border rounded-lg p-6 hover:border-primary/50 transition-colors"
              >
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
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
                <h2 className="text-xl font-semibold text-foreground mb-2">
                  <Link
                    href={`/blog/${post.slug}`}
                    className="hover:text-primary transition-colors"
                  >
                    {post.title}
                  </Link>
                </h2>
                <p className="text-muted-foreground text-sm leading-relaxed mb-4">
                  {post.description}
                </p>
                <Link
                  href={`/blog/${post.slug}`}
                  className="text-primary text-sm font-medium hover:underline"
                >
                  Read more →
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

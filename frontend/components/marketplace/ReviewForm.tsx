"use client";

import { useState } from "react";
import { StarRating } from "./StarRating";
import { Button } from "@/components/ui/Button";

interface ReviewFormProps {
  onSubmit: (rating: number, comment: string) => Promise<void>;
}

export function ReviewForm({ onSubmit }: ReviewFormProps) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === 0) { setError("Please select a star rating."); return; }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(rating, comment);
      setRating(0);
      setComment("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit review.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium mb-2" style={{ color: "var(--u2-text-muted)" }}>
          Your Rating
        </label>
        <StarRating value={rating} onChange={setRating} size="lg" />
      </div>

      <div>
        <label className="block text-sm font-medium mb-2" style={{ color: "var(--u2-text-muted)" }}>
          Comment (optional)
        </label>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Share your experience with this product..."
          rows={3}
          maxLength={500}
          className="w-full rounded-lg border px-3 py-2 text-sm resize-none outline-none transition-colors focus:border-[#00f0ff]/50"
          style={{
            borderColor: "var(--u2-border-subtle)",
            background: "var(--u2-surface-overlay)",
            color: "var(--u2-text-primary)",
          }}
        />
        <div className="text-right text-[10px] mt-1" style={{ color: "var(--u2-text-muted)" }}>{comment.length}/500</div>
      </div>

      {error && <p className="text-xs text-[#ff3366]">{error}</p>}

      <Button type="submit" disabled={submitting || rating === 0} className="bg-[#00f0ff] text-black font-bold hover:bg-[#00f0ff]/80">
        {submitting ? "Submitting..." : "Submit Review"}
      </Button>
    </form>
  );
}

'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center" style={{ background: 'var(--u2-surface-base)' }}>
      <h2 className="text-xl font-bold font-display mb-3" style={{ color: 'var(--u2-text-primary)' }}>Bir hata oluştu</h2>
      <p className="text-sm mb-6" style={{ color: 'var(--u2-text-muted)' }}>Eğitim sayfasında beklenmeyen bir hata oluştu.</p>
      <button onClick={reset} className="px-4 py-2 bg-[var(--u2-edu-accent)] text-white font-bold rounded-xl hover:opacity-90 transition-all text-sm">
        Tekrar Dene
      </button>
    </div>
  );
}

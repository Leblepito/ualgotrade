"use client";

import Link from "next/link";
import { Modal, ModalFooter } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";

export function UpgradeModal({
  open,
  title,
  description,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} size="lg" title={title} description={description}>
      <div className="mb-2">
        <Badge variant="secondary">Pro / Premium</Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm mt-4">
        <Card className="p-3">
          <div className="text-[var(--u2-text-primary)] font-semibold">Pro Indicators</div>
          <div className="mt-1 text-[var(--u2-text-muted)]">Order Block / Breaker Block, Elliott Wave</div>
        </Card>
        <Card className="p-3">
          <div className="text-[var(--u2-text-primary)] font-semibold">Funding</div>
          <div className="mt-1 text-[var(--u2-text-muted)]">Unblur aggregated funding rate</div>
        </Card>
        <Card className="p-3">
          <div className="text-[var(--u2-text-primary)] font-semibold">Backtests</div>
          <div className="mt-1 text-[var(--u2-text-muted)]">20/day (Pro) &bull; 50/day (Premium)</div>
        </Card>
      </div>

      <ModalFooter className="flex-col sm:flex-row mt-4 px-0">
        <Link href="/pricing" className="flex-1">
          <Button variant="default" size="default" className="w-full">
            View plans
          </Button>
        </Link>
        <Button variant="secondary" size="default" className="flex-1" onClick={onClose}>
          Not now
        </Button>
      </ModalFooter>

      <p className="text-[11px] text-[var(--u2-text-muted)] mt-2">
        Tip: if you&apos;re just exploring, start with Support/Resistance &mdash; it&apos;s included in the Free plan.
      </p>
    </Modal>
  );
}

"use client";
import { Suspense } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/skeleton";
import { Minimize2, X } from "lucide-react";

interface Props {
  title: string;
  children: React.ReactNode;
  onRemove?: () => void;
  onMinimize?: () => void;
  minimized?: boolean;
}

export default function WidgetWrapper({ title, children, onRemove, onMinimize, minimized }: Props) {
  return (
    <Card className="h-full flex flex-col overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between py-2 px-4 space-y-0 cursor-move drag-handle">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <div className="flex gap-1">
          {onMinimize && (
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onMinimize}>
              <Minimize2 className="h-3 w-3" />
            </Button>
          )}
          {onRemove && (
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onRemove}>
              <X className="h-3 w-3" />
            </Button>
          )}
        </div>
      </CardHeader>
      {!minimized && (
        <CardContent className="flex-1 overflow-auto p-4 pt-0">
          <Suspense fallback={<Skeleton className="h-full w-full" />}>
            {children}
          </Suspense>
        </CardContent>
      )}
    </Card>
  );
}

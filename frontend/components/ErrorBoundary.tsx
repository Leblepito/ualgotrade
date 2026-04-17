"use client";

import { Component, ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/Button";
import { useI18n } from "@/lib/i18n/useI18n";

function ErrorBoundaryFallback() {
  const { t } = useI18n();
  return (
    <div className="flex items-center justify-center min-h-[200px] p-6">
      <Alert variant="destructive" className="max-w-md">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>{t("error_boundary_title")}</AlertTitle>
        <AlertDescription>
          {t("error_boundary_message")}
        </AlertDescription>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => typeof window !== "undefined" && window.location.reload()}>
          {t("error_boundary_reload")}
        </Button>
      </Alert>
    </div>
  );
}

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return <ErrorBoundaryFallback />;
    }
    return this.props.children;
  }
}

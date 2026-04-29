import { Fragment, type ReactNode } from "react";
import { Icon } from "./Icon";

export interface BreadcrumbProps {
  items: ReactNode[];
}

export function Breadcrumb({ items }: BreadcrumbProps) {
  return (
    <nav style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12 }}>
      {items.map((it, i) => (
        <Fragment key={i}>
          <span style={{
            color: i === items.length - 1 ? "#fff" : "#94a3b8",
            fontWeight: i === items.length - 1 ? 600 : 400,
          }}>
            {it}
          </span>
          {i < items.length - 1 && (
            <Icon name="ChevronRight" size={12} style={{ color: "#475569" }} />
          )}
        </Fragment>
      ))}
    </nav>
  );
}

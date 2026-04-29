"use client";

import * as Lucide from "lucide-react";
import type { LucideProps } from "lucide-react";
import type { ComponentType } from "react";

export type IconName = string;

export interface IconProps extends Omit<LucideProps, "ref"> {
  name: IconName;
  size?: number;
  strokeWidth?: number;
}

export function Icon({ name, size = 16, strokeWidth = 1.75, ...rest }: IconProps) {
  const Comp = (Lucide as unknown as Record<string, ComponentType<LucideProps>>)[name];
  if (!Comp) return null;
  return <Comp size={size} strokeWidth={strokeWidth} {...rest} />;
}

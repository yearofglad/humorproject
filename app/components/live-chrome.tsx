"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
export function LiveChrome({children}:{children:ReactNode}) {
  return usePathname() === "/demo" ? null : children;
}

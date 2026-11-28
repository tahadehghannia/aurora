"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { Sidebar } from "@/components/navigation/sidebar";
import { SIDEBAR_COOKIE } from "@/components/navigation/sidebar-constants";

interface SidebarFrameProps {
  user: { name?: string | null; email?: string | null; image?: string | null };
  initialCollapsed: boolean;
  children: React.ReactNode;
}

/**
 * Holds the collapsed state and moves the page with the rail. The choice is
 * kept in a cookie so the server renders the same width on the next visit.
 */
export function SidebarFrame({ user, initialCollapsed, children }: SidebarFrameProps) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`;
  };

  return (
    <>
      <Sidebar user={user} collapsed={collapsed} onToggleCollapsed={toggle} />
      <main
        className={cn(
          "min-h-full pb-20 transition-[margin] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] md:pb-0",
          collapsed ? "md:ml-[5.25rem]" : "md:ml-60"
        )}
      >
        {children}
      </main>
    </>
  );
}

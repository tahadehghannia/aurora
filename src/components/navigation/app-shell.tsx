import { Suspense } from "react";
import { SidebarFrame } from "@/components/navigation/sidebar-frame";
import { SidebarIdentity } from "@/components/navigation/sidebar-identity";
import { BottomNav } from "@/components/navigation/bottom-nav";

interface AppShellProps {
  user: { id: string; name?: string | null; email?: string | null; image?: string | null };
  /** From the sidebar cookie, so a collapsed rail renders collapsed on first paint. */
  initialCollapsed: boolean;
  children: React.ReactNode;
}

export function AppShell({ user, initialCollapsed, children }: AppShellProps) {
  const person = { name: user.name, email: user.email, image: user.image };
  return (
    <div className="min-h-full">
      <SidebarFrame user={person} initialCollapsed={initialCollapsed}>
        {children}
      </SidebarFrame>
      <BottomNav user={person} />
      {/* The identity streams in after the shell; navigation never waits for it. */}
      <Suspense fallback={null}>
        <SidebarIdentity userId={user.id} />
      </Suspense>
    </div>
  );
}

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { AppShell } from "@/components/navigation/app-shell";
import { SIDEBAR_COOKIE } from "@/components/navigation/sidebar-constants";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [session, cookieStore] = await Promise.all([auth(), cookies()]);
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <AppShell
      user={{ id: session.user.id, name: session.user.name, email: session.user.email, image: session.user.image }}
      initialCollapsed={cookieStore.get(SIDEBAR_COOKIE)?.value === "collapsed"}
    >
      {children}
    </AppShell>
  );
}

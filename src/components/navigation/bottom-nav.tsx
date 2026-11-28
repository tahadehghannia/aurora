"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "@/components/navigation/nav-items";
import { markIdentitySeen, useNavIdentity } from "@/components/navigation/identity-store";
import { EASE_OUT } from "@/components/motion/tokens";

interface BottomNavProps {
  user: { name?: string | null; email?: string | null; image?: string | null };
}

/**
 * Phone navigation: the five primary destinations, Profile among them as the
 * user's own face rather than a generic person glyph, because it's where
 * their Entertainment Identity lives. Settings stays reachable from Profile.
 */
export function BottomNav({ user }: BottomNavProps) {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const { name: identityName, hasUpdate } = useNavIdentity();
  const initials = (user.name ?? user.email ?? "?")
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const profileActive = pathname === "/profile" || (pathname.startsWith("/profile/") && !pathname.startsWith("/profile/settings"));
  useEffect(() => {
    if (profileActive) markIdentitySeen();
  }, [profileActive, identityName]);

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-around px-2">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isProfile = href === "/profile";
          const active = isProfile ? profileActive : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                aria-label={isProfile ? `Profile${identityName ? `, ${identityName}` : ""}${hasUpdate ? ", something new in your taste" : ""}` : undefined}
                className={cn(
                  "relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-caption transition-[color,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.94]",
                  active ? "font-semibold text-foreground" : "text-muted-foreground"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="bottom-nav-active"
                    transition={reduced ? { duration: 0 } : { duration: 0.28, ease: EASE_OUT }}
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-brand"
                  />
                )}
                {isProfile ? (
                  <span className="relative">
                    <span
                      className={cn(
                        "flex size-6 items-center justify-center overflow-hidden rounded-full bg-secondary text-[0.6rem] font-semibold text-foreground transition-shadow duration-200",
                        active ? "shadow-[0_0_0_1.5px_var(--background),0_0_0_3px_var(--brand)]" : "shadow-[0_0_0_1px_var(--border)]"
                      )}
                    >
                      {user.image ? (
                        // eslint-disable-next-line @next/next/no-img-element -- user avatars come from arbitrary auth providers
                        <img src={user.image} alt="" className="size-full object-cover" />
                      ) : (
                        <span aria-hidden>{initials}</span>
                      )}
                    </span>
                    {hasUpdate && (
                      <span aria-hidden className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-brand shadow-[0_0_0_1.5px_var(--background)]" />
                    )}
                  </span>
                ) : (
                  <Icon size={22} strokeWidth={active ? 2.2 : 1.75} aria-hidden className={cn("transition-colors duration-200", active && "text-brand")} />
                )}
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

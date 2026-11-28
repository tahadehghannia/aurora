"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { signOut } from "next-auth/react";
import { FolderHeart, ListMusic, LogOut, PanelLeftClose, PanelLeftOpen, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo, LogoMark } from "@/components/brand/logo";
import { NAV_ITEMS } from "@/components/navigation/nav-items";
import { ThemeToggle } from "@/components/navigation/theme-toggle";
import { markIdentitySeen, useNavIdentity } from "@/components/navigation/identity-store";
import { EASE_OUT } from "@/components/motion/tokens";

interface SidebarProps {
  user: { name?: string | null; email?: string | null; image?: string | null };
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

type Group = "main" | "library" | "personal";

const MAIN_ITEMS = NAV_ITEMS.filter((item) => item.href !== "/profile");
const LIBRARY_ITEMS = [
  { href: "/library/collections", label: "Collections", icon: FolderHeart },
  { href: "/library/playlists", label: "Playlists", icon: ListMusic },
] as const;
const SETTINGS_HREF = "/profile/settings";

/**
 * A small, deliberate nudge per icon on hover, so each destination responds
 * in its own way without anything spinning or looping.
 */
const ICON_NUDGE: Record<string, string> = {
  "/home": "group-hover/item:scale-110",
  "/discover": "group-hover/item:scale-110",
  "/search": "group-hover/item:translate-x-px group-hover/item:scale-105",
  "/library": "group-hover/item:-translate-y-px",
  "/library/collections": "group-hover/item:-translate-y-px",
  "/library/playlists": "group-hover/item:translate-x-px",
  [SETTINGS_HREF]: "group-hover/item:scale-105",
};

function isActive(pathname: string, href: string): boolean {
  if (href === "/library") {
    // The library groups own their sub-pages; "Library" is its overview.
    return pathname === "/library" || (pathname.startsWith("/library/") && !LIBRARY_ITEMS.some((i) => pathname.startsWith(i.href)));
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Aurora's sidebar: three floating groups on a dark rail. Content first, the
 * library next, and at the bottom the user's own space, where Profile, the
 * home of their Entertainment Identity, is the largest target in the rail.
 *
 * One active surface moves between items as the user navigates, so a change
 * of page reads as a single continuous movement rather than two states
 * blinking.
 */
export function Sidebar({ user, collapsed, onToggleCollapsed }: SidebarProps) {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const { name: identityName, hasUpdate } = useNavIdentity();

  const profileActive = pathname === "/profile" || (pathname.startsWith("/profile/") && !pathname.startsWith(SETTINGS_HREF));
  const settingsActive = pathname.startsWith(SETTINGS_HREF);

  const activeGroup: Group | null = profileActive || settingsActive
    ? "personal"
    : LIBRARY_ITEMS.some((i) => isActive(pathname, i.href))
      ? "library"
      : MAIN_ITEMS.some((i) => isActive(pathname, i.href))
        ? "main"
        : null;

  // Opening Profile is what "seeing" an identity update means.
  useEffect(() => {
    if (profileActive) markIdentitySeen();
  }, [profileActive, identityName]);

  const surface = reduced ? { duration: 0 } : { duration: 0.32, ease: EASE_OUT };

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        "group/sidebar fixed inset-y-0 left-0 z-40 hidden flex-col bg-sidebar p-3 transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] md:flex",
        collapsed ? "w-[5.25rem]" : "w-60"
      )}
    >
      <Link
        href="/home"
        aria-label="Aurora home"
        className="relative mb-5 flex h-12 items-center overflow-hidden rounded-2xl px-[1.4rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className={cn("whitespace-nowrap transition-opacity duration-300", collapsed ? "opacity-0" : "opacity-100")}>
          <Logo />
        </span>
        <LogoMark className={cn("absolute h-5 w-5 transition-opacity duration-300", collapsed ? "opacity-100" : "opacity-0")} />
      </Link>

      <LayoutGroup id="sidebar">
        <NavGroup label="Main" emphasized={activeGroup === "main"}>
          {MAIN_ITEMS.map(({ href, label, icon }) => (
            <NavItem key={href} href={href} label={label} icon={icon} active={isActive(pathname, href)} collapsed={collapsed} surface={surface} />
          ))}
        </NavGroup>

        <p
          aria-hidden
          className={cn(
            "mb-1.5 mt-5 h-4 px-4 text-caption font-medium text-muted-foreground/80 transition-opacity duration-300",
            collapsed && "opacity-0"
          )}
        >
          Your library
        </p>
        <NavGroup label="Your library" emphasized={activeGroup === "library"}>
          {LIBRARY_ITEMS.map(({ href, label, icon }) => (
            <NavItem key={href} href={href} label={label} icon={icon} active={isActive(pathname, href)} collapsed={collapsed} surface={surface} compact />
          ))}
        </NavGroup>

        {/* Intentional space: the rail breathes between content and self. */}
        <div className="min-h-6 flex-1" />

        <NavGroup label="You" emphasized={activeGroup === "personal"}>
          <ProfileItem
            user={user}
            identityName={identityName}
            hasUpdate={hasUpdate}
            active={profileActive}
            collapsed={collapsed}
            surface={surface}
          />
          <NavItem href={SETTINGS_HREF} label="Settings" icon={Settings} active={settingsActive} collapsed={collapsed} surface={surface} compact />
        </NavGroup>
      </LayoutGroup>

      <div className={cn("mt-3 flex items-center gap-1 px-1.5", collapsed ? "flex-col" : "justify-between")}>
        <div className={cn("flex items-center gap-1", collapsed && "flex-col")}>
          <ThemeToggle />
          <RailButton label="Sign out" onClick={() => signOut({ callbackUrl: "/" })} collapsed={collapsed}>
            <LogOut size={17} aria-hidden />
          </RailButton>
        </div>
        <RailButton
          label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={onToggleCollapsed}
          collapsed={collapsed}
          aria-expanded={!collapsed}
        >
          {collapsed ? <PanelLeftOpen size={17} aria-hidden /> : <PanelLeftClose size={17} aria-hidden />}
        </RailButton>
      </div>
    </aside>
  );
}

function NavGroup({ label, emphasized, children }: { label: string; emphasized: boolean; children: React.ReactNode }) {
  return (
    <nav
      aria-label={label}
      className={cn(
        "flex flex-col gap-0.5 rounded-[1.4rem] p-1.5 transition-[background-color,box-shadow] duration-[400ms]",
        // The group holding the current page steps forward a little.
        // Light theme draws groups on a soft grey, since card and rail are both white there.
        emphasized
          ? "bg-sidebar-accent/80 shadow-[inset_0_0_0_1px_var(--border)] dark:bg-card"
          : "bg-sidebar-accent/45 dark:bg-card/55"
      )}
    >
      {children}
    </nav>
  );
}

interface NavItemProps {
  href: string;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string; "aria-hidden"?: boolean }>;
  active: boolean;
  collapsed: boolean;
  surface: object;
  /** Library and Settings sit one step below the main destinations. */
  compact?: boolean;
}

function NavItem({ href, label, icon: Icon, active, collapsed, surface, compact }: NavItemProps) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group/item relative flex items-center gap-3 rounded-2xl px-[0.875rem] outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]",
        compact ? "h-10 text-body-sm" : "h-11 text-body-md",
        active ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"
      )}
    >
      {active && <motion.span layoutId="sidebar-active" transition={surface} className="absolute inset-0 rounded-2xl bg-surface-active" />}
      {!active && (
        <span aria-hidden className="absolute inset-0 rounded-2xl bg-muted opacity-0 transition-opacity duration-200 group-hover/item:opacity-100" />
      )}
      <Icon
        size={compact ? 18 : 20}
        strokeWidth={active ? 2.2 : 1.75}
        aria-hidden
        className={cn(
          "relative shrink-0 transition-[transform,color] duration-200 ease-out motion-reduce:transform-none",
          active ? "text-brand" : ICON_NUDGE[href]
        )}
      />
      <span className={cn("relative truncate transition-opacity duration-200", collapsed ? "opacity-0" : "opacity-100")}>{label}</span>
      {collapsed && <RailTooltip label={label} />}
    </Link>
  );
}

function ProfileItem({
  user,
  identityName,
  hasUpdate,
  active,
  collapsed,
  surface,
}: {
  user: SidebarProps["user"];
  identityName: string | null;
  hasUpdate: boolean;
  active: boolean;
  collapsed: boolean;
  surface: object;
}) {
  const initials = (user.name ?? user.email ?? "?")
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const subtitle = identityName ?? "Entertainment DNA";

  return (
    <Link
      href="/profile"
      aria-current={active ? "page" : undefined}
      aria-label={`Profile, ${subtitle}${hasUpdate ? ", something new in your taste" : ""}`}
      className={cn(
        "group/item relative flex h-14 items-center gap-3 rounded-2xl px-1 outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]",
        active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
      )}
    >
      {active && <motion.span layoutId="sidebar-active" transition={surface} className="absolute inset-0 rounded-2xl bg-surface-active" />}
      {!active && (
        <span aria-hidden className="absolute inset-0 rounded-2xl bg-muted opacity-0 transition-opacity duration-200 group-hover/item:opacity-100" />
      )}

      <span className="relative shrink-0">
        <span
          className={cn(
            "flex size-10 items-center justify-center overflow-hidden rounded-full bg-secondary text-body-sm font-semibold text-foreground transition-[transform,box-shadow] duration-300 ease-out",
            // Active: a burgundy ring with a little depth, never a glow.
            active
              ? "scale-[1.04] shadow-[0_0_0_2px_var(--surface-active),0_0_0_3.5px_var(--brand),0_6px_14px_-6px_rgba(0,0,0,0.6)]"
              : "shadow-[0_0_0_1px_var(--border)] group-hover/item:scale-[1.04] motion-reduce:transform-none"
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
          <span
            aria-hidden
            className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-brand shadow-[0_0_0_2px_var(--card)]"
            title="Something new in your taste"
          />
        )}
      </span>

      <span className={cn("relative min-w-0 overflow-hidden transition-opacity duration-200", collapsed ? "opacity-0" : "opacity-100")}>
        <span className={cn("block text-body-md", active ? "font-semibold" : "font-medium text-foreground/90 group-hover/item:text-foreground")}>
          Profile
        </span>
        <span
          className={cn(
            "block truncate text-caption transition-colors duration-200",
            active ? "text-cinematic-300" : "text-muted-foreground group-hover/item:text-foreground/80"
          )}
        >
          {subtitle}
        </span>
      </span>

      {collapsed && <RailTooltip label={`Profile · ${subtitle}`} />}
    </Link>
  );
}

function RailButton({
  label,
  onClick,
  collapsed,
  children,
  ...rest
}: {
  label: string;
  onClick: () => void;
  collapsed: boolean;
  children: React.ReactNode;
  "aria-expanded"?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="group/item relative flex size-9 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-200 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95"
      {...rest}
    >
      {children}
      {collapsed && <RailTooltip label={label} />}
    </button>
  );
}

/**
 * When collapsed, each item names itself on hover or keyboard focus. Plain
 * CSS so it costs nothing until it's needed; the item keeps its accessible
 * name either way, so this is only visual.
 */
function RailTooltip({ label }: { label: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-[calc(100%+0.75rem)] top-1/2 z-50 -translate-y-1/2 translate-x-[-4px] whitespace-nowrap rounded-lg bg-popover px-2.5 py-1.5 text-caption font-medium text-popover-foreground opacity-0 shadow-md ring-1 ring-border transition-[opacity,transform] duration-200 group-hover/item:translate-x-0 group-hover/item:opacity-100 group-focus-visible/item:translate-x-0 group-focus-visible/item:opacity-100"
    >
      {label}
    </span>
  );
}

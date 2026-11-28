import { getEntertainmentIdentity } from "@/lib/taste/identity";
import { isTakingShape } from "@/lib/taste/identity-types";
import { IdentityBridge, type NavIdentity } from "@/components/navigation/identity-store";

async function loadNavIdentity(userId: string): Promise<NavIdentity | null> {
  try {
    const identity = await getEntertainmentIdentity(userId);
    if (isTakingShape(identity)) return { name: null, updateKey: "" };
    const emerging = identity.narrative.emergingTraits;
    return {
      name: identity.archetype.name,
      updateKey: emerging.length > 0 ? `${identity.archetype.key}:${[...emerging].sort().join(",")}` : "",
    };
  } catch {
    return null;
  }
}

/**
 * Streams the user's identity into the navigation. Never blocks it: the
 * shell renders first with a neutral Profile label, and this fills it in.
 * A failure just leaves the neutral label.
 */
export async function SidebarIdentity({ userId }: { userId: string }) {
  const identity = await loadNavIdentity(userId);
  if (!identity) return null;
  return <IdentityBridge name={identity.name} updateKey={identity.updateKey} />;
}

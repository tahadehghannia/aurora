import { Reveal } from "@/components/motion/reveal";
import { ScrollTrack } from "@/components/home/media-row";
import { CrossMediaTile, RELATIONSHIP_LABEL } from "@/components/content/cross-media-tile";
import type { CrossMediaResult, RelationshipType } from "@/lib/crossmedia/types";

const ORDER: RelationshipType[] = ["DIRECT_RELATIONSHIP", "TASTE_BASED", "MOOD_BASED", "COMMUNITY_BASED"];

/**
 * "Explore beyond this": the same feeling in other media. Connections are
 * grouped by what kind of link they are, so a factual relationship ("by this
 * artist") is never presented alongside, or as, a suggestion. Renders nothing
 * when there's no meaningful connection.
 */
export function ExploreBeyond({ result, title = "Explore beyond this" }: { result: CrossMediaResult | null; title?: string }) {
  if (!result || result.connections.length === 0) return null;

  const groups = ORDER.map((type) => ({
    type,
    items: result.connections.filter((c) => c.relationshipType === type),
  })).filter((group) => group.items.length > 0);

  return (
    <Reveal as="section" aria-labelledby="beyond-heading" className="flex flex-col gap-5">
      <div className="px-4 sm:px-8">
        <h2 id="beyond-heading" className="text-h6 font-semibold tracking-tight text-foreground sm:text-h5">
          {title}
        </h2>
        <p className="mt-0.5 text-body-sm text-muted-foreground">
          Where {result.sourceTitle} leads in other media.
        </p>
      </div>
      {groups.map((group) => (
        <div key={group.type} className="flex flex-col gap-3">
          {/* Always labelled: a suggestion must never pass for a fact. */}
          <h3 className="px-4 text-body-sm font-medium text-muted-foreground sm:px-8">{RELATIONSHIP_LABEL[group.type]}</h3>
          <ScrollTrack>
            {group.items.map((connection) => (
              <CrossMediaTile key={`${connection.card.kind}-${connection.card.id}`} connection={connection} from="crossmedia" />
            ))}
          </ScrollTrack>
        </div>
      ))}
    </Reveal>
  );
}

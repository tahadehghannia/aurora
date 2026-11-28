import { ContentCard } from "@/components/content/content-card";
import { MediaRow, ScrollTrack } from "@/components/home/media-row";
import { Reveal } from "@/components/motion/reveal";
import { CrossMediaTile } from "@/components/content/cross-media-tile";
import type { RecommendedCard } from "@/types/content";
import type { CrossMediaConnection, CrossMediaResult } from "@/lib/crossmedia/types";

interface BecauseYouLovedProps {
  similar: { sourceTitle: string; items: RecommendedCard[] } | null;
  crossMedia: CrossMediaResult | null;
}

/**
 * "Because you loved X": more of the same medium, then, only when real mood
 * or taste bridges exist, the same feeling across other media. The cross-media
 * strip is where Aurora differs from a streaming catalogue, so it sits inside
 * the section it grows out of instead of in a separate, context-free row.
 */
export function BecauseYouLoved({ similar, crossMedia }: BecauseYouLovedProps) {
  const connections = crossMedia?.connections ?? [];
  const sameSource = similar && crossMedia && similar.sourceTitle === crossMedia.sourceTitle;

  if (similar && similar.items.length > 0) {
    return (
      <div className="flex flex-col gap-8">
        <MediaRow id="because" title={`Because you loved ${similar.sourceTitle}`} subtitle="Similar in genre and mood, ranked by your taste.">
          {similar.items.map((item) => (
            <ContentCard key={`${item.kind}-${item.id}`} card={item} from="because" />
          ))}
        </MediaRow>
        {connections.length > 0 && (
          <AcrossMedia
            title={sameSource ? `${similar.sourceTitle}, across media` : `Across media, from ${crossMedia!.sourceTitle}`}
            connections={connections}
          />
        )}
      </div>
    );
  }

  if (connections.length > 0) {
    return <AcrossMedia title={`Across media, from ${crossMedia!.sourceTitle}`} connections={connections} />;
  }
  return null;
}

function AcrossMedia({ title, connections }: { title: string; connections: CrossMediaConnection[] }) {
  return (
    <Reveal as="section" className="flex flex-col gap-4" aria-labelledby="across-media-heading">
      <div className="px-4 sm:px-8">
        <h3 id="across-media-heading" className="text-body-lg font-semibold tracking-tight text-foreground">
          {title}
        </h3>
        <p className="text-body-sm text-muted-foreground">The same feeling in a series, an album or an artist.</p>
      </div>
      <ScrollTrack>
        {connections.map((connection) => (
          <CrossMediaTile key={`${connection.card.kind}-${connection.card.id}`} connection={connection} from="crossmedia" />
        ))}
      </ScrollTrack>
    </Reveal>
  );
}

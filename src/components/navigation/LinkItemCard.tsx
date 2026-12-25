import { memo, type CSSProperties } from "react";
import { ArrowUpRight, Sparkles } from "lucide-react";
import type { LinkItem } from "../../data";
import { ItemIcon } from "../icons/ItemIcon";
import { LatencyBadge } from "./LatencyBadge";
import { connectivityKey } from "../../stores/connectivity-store";

export const LinkItemCard = memo(function LinkItemCard({
  item,
  index,
}: {
  item: LinkItem;
  index: number;
}) {
  return (
    <a
      className={`link-card ${item.featured ? "is-featured" : ""}`}
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      style={{ "--card-index": index } as CSSProperties}
    >
      <span className="link-icon">
        <ItemIcon icon={item.icon} iconKind={item.iconKind} iconUrl={item.iconUrl} websiteUrl={item.url} size={22} />
      </span>
      <span className="link-copy">
        <span className="link-copy-header">
          <strong>{item.name}</strong>
          {item.featured && (
            <Sparkles size={13} className="link-featured-mark" aria-label="重点收藏" />
          )}
        </span>
        {item.description && <small title={item.description}>{item.description}</small>}
      </span>
      <span className="link-trailing">
        {item.connectivityEnabled !== false && <LatencyBadge connectivityKey={connectivityKey.link(item.id)} />}
        <ArrowUpRight className="link-arrow" size={15} aria-hidden="true" />
      </span>
    </a>
  );
});

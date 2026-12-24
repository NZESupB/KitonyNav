import { useMemo, useState } from "react";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Tabs } from "radix-ui";
import { NavLink } from "react-router-dom";
import { ArrowUpRight, RefreshCw, Settings2 } from "lucide-react";
import { ItemIcon } from "../components/icons/ItemIcon";
import type { BootstrapData, UpdateItem } from "../data";

const SOURCES = ["全部", "RSS", "YouTube", "GitHub"] as const;
type SourceFilter = (typeof SOURCES)[number];

function formatUpdateTime(item: UpdateItem) {
  if (item.time && item.time.trim()) return item.time;
  if (item.publishedAt) {
    const parsed = Date.parse(item.publishedAt);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toLocaleDateString("zh-CN");
    }
  }
  return "未知时间";
}

export default function UpdatesPage({ data }: { data: BootstrapData }) {
  const queryClient = useQueryClient();
  const isFetching = useIsFetching({ queryKey: ["bootstrap"] }) > 0;
  const [filter, setFilter] = useState<SourceFilter>("全部");

  const counts = useMemo(() => {
    const map: Record<SourceFilter, number> = {
      全部: data.updates.length,
      RSS: 0,
      YouTube: 0,
      GitHub: 0,
    };
    for (const item of data.updates) {
      if (item.source in map) {
        map[item.source] += 1;
      }
    }
    return map;
  }, [data.updates]);

  const updates = useMemo(
    () => (filter === "全部" ? data.updates : data.updates.filter((item) => item.source === filter)),
    [data.updates, filter],
  );

  const handleRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["bootstrap"] });
  };

  return (
    <motion.main
      className="page-content updates-page route-page-container"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="page-heading">
        <div>
          <span className="eyebrow">订阅与缓存</span>
          <h1>动态</h1>
          <p>把 RSS、YouTube 和 GitHub 的最新条目汇集在安静的细线台账里。</p>
        </div>
        <button
          type="button"
          className="primary-button"
          disabled={isFetching}
          onClick={handleRefresh}
          aria-busy={isFetching}
        >
          <span className="btn-async-slot">
            <span data-hidden={isFetching ? "true" : undefined} aria-hidden={isFetching}>
              <RefreshCw size={16} aria-hidden="true" /> 刷新全部
            </span>
            <span data-hidden={!isFetching ? "true" : undefined} aria-hidden={!isFetching}>
              <RefreshCw size={16} className="spin" aria-hidden="true" /> 刷新中…
            </span>
          </span>
        </button>
      </div>

      <Tabs.Root value={filter} onValueChange={(value) => setFilter(value as SourceFilter)}>
        <Tabs.List className="filter-tabs" aria-label="动态来源">
          {SOURCES.map((item) => (
            <Tabs.Trigger value={item} className={filter === item ? "active" : ""} key={item}>
              {filter === item && (
                <motion.span
                  layoutId="active-filter-tab"
                  className="tab-pill-active"
                  transition={{ type: "spring", bounce: 0.14, duration: 0.32 }}
                />
              )}
              <span>{item}</span>
              <span className="tab-count">{counts[item]}</span>
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <Tabs.Content value={filter}>
          {updates.length > 0 ? (
            <div className="updates-table">
              {updates.map((item) => {
                const timeText = formatUpdateTime(item);
                return (
                  <a
                    className="updates-table-row"
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    key={item.id}
                  >
                    <span className={`source-chip ${item.source.toLowerCase()}`}>
                      <ItemIcon icon={item.source === "RSS" ? "rss" : item.source.toLowerCase()} size={14} />
                      {item.source}
                    </span>
                    <span className="updates-table-main">
                      <span className="updates-table-title">{item.title}</span>
                      <time className="updates-table-time-mobile">{timeText}</time>
                    </span>
                    <time className="updates-table-time-desktop">{timeText}</time>
                    <ArrowUpRight size={16} className="updates-table-arrow" aria-hidden="true" />
                  </a>
                );
              })}
            </div>
          ) : (
            <div className="empty-updates" role="status">
              <p>
                {filter === "全部"
                  ? "暂无缓存动态，可在设置中添加订阅源或稍后刷新。"
                  : `当前 ${filter} 来源暂无缓存条目。`}
              </p>
              <div className="empty-updates-actions">
                <button type="button" className="quiet-button" disabled={isFetching} onClick={handleRefresh}>
                  <RefreshCw size={15} className={isFetching ? "spin" : ""} /> 重新读取
                </button>
                <NavLink to="/admin" className="primary-button">
                  <Settings2 size={15} /> 管理订阅
                </NavLink>
              </div>
            </div>
          )}
        </Tabs.Content>
      </Tabs.Root>
    </motion.main>
  );
}

import { useRef } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import { useSearchShortcut } from "../../hooks/use-search-shortcut";
import { SearchEngineSelect } from "./SearchEngineSelect";

export function SearchBar({
  query,
  onChange,
  engine,
  onEngineChange,
  onSearch,
  resultCount,
}: {
  query: string;
  onChange: (value: string) => void;
  engine: string;
  onEngineChange: (value: string) => void;
  onSearch: () => void;
  resultCount?: number;
}) {
  const input = useRef<HTMLInputElement>(null);
  const shortcut = useSearchShortcut(input);
  const hasQuery = Boolean(query.trim());

  return (
    <div className="search-wrap">
      <form
        className={`search-box ${query ? "has-value" : ""}`}
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          onSearch();
        }}
      >
        <Search size={21} strokeWidth={1.75} className="search-box-icon" aria-hidden="true" />
        <input
          ref={input}
          value={query}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229)) {
              event.preventDefault();
            }
          }}
          placeholder={`搜索收藏或使用 ${engine}（${shortcut.label}）`}
          aria-label="搜索收藏或使用搜索引擎"
          aria-keyshortcuts={shortcut.ariaShortcut}
        />
        <div className="search-actions">
          {query && (
            <button
              type="button"
              className="icon-button subtle search-clear-btn"
              onClick={() => {
                onChange("");
                input.current?.focus();
              }}
              aria-label="清空搜索"
              title="清空搜索"
            >
              <X size={16} />
            </button>
          )}
          <SearchEngineSelect value={engine} onValueChange={onEngineChange} />
          <button
            type="submit"
            className="primary-button search-submit-btn"
            disabled={!hasQuery}
            aria-label={`使用 ${engine} 搜索`}
            title={`使用 ${engine} 搜索`}
          >
            <span className="search-submit-text">搜索</span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </button>
          <kbd className="search-shortcut" aria-hidden="true">{shortcut.label}</kbd>
        </div>
      </form>
      <div className="search-meta-row">
        <p className="search-help">输入筛选收藏，按 Enter 使用 {engine} 搜索</p>
        {hasQuery && typeof resultCount === "number" && (
          <span className="search-result-badge" role="status">
            匹配 {resultCount} 个收藏
          </span>
        )}
      </div>
    </div>
  );
}

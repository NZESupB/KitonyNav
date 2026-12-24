import { lazy, memo, Suspense, useDeferredValue, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, MotionConfig, useReducedMotion } from "motion/react";
import { Dialog, DropdownMenu } from "radix-ui";
import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import {
  Activity, ArrowUpRight, Check, ChevronDown, ChevronRight, CircleAlert,
  House, Menu, MessageCircle, Monitor, Moon, PanelLeftClose, PanelLeftOpen,
  RefreshCw, Rss, Search, Settings2, Sun, X,
} from "lucide-react";
import { formatConnectivity } from "./lib/connectivity";
import { useMediaQuery } from "./hooks/use-media-query";
import { UI_STORAGE_KEY, useUIStore, type Theme } from "./stores/ui-store";
import { ClockProvider } from "./hooks/use-clock";
import { ClockDateWidget } from "./components/clock/ClockDateWidget";
import { SearchBar } from "./components/search/SearchBar";
import { CategoryOutline } from "./components/navigation/CategoryOutline";
import { CategorySection } from "./components/navigation/CategorySection";
import { NetworkPanel } from "./components/network/NetworkPanel";
import { CHECKING_RESULT, connectivityKey, useConnectivity } from "./stores/connectivity-store";
import { WeatherWidget } from "./components/weather/WeatherWidget";
import { useCategoryOutline } from "./hooks/use-category-outline";
import { directoryCategories } from "./lib/directory";
import { buildSearchUrl, resolveEngine } from "./lib/search";
import { defaultAppearance } from "./lib/appearance";
import { fetchBootstrap } from "./api";
import { normalizeBootstrap, type BootstrapData, type ServiceStatus, type UpdateItem } from "./data";
import { useDeviceConnectivity } from "./hooks/use-connectivity";

// 设置页与动态页不在首屏，按路由懒加载以减小首屏 JS
const AdminPage = lazy(() => import("./pages/AdminPage"));
const UpdatesPage = lazy(() => import("./pages/UpdatesPage"));
const routeFallback = <div className="app-loading" role="status"><div className="loading-orb" /><span>正在加载页面</span></div>;

function relativeTime(value: string) {
  const parsed = Date.parse(value);
  if (!Number.isNaN(parsed)) {
    const delta = Math.max(0, Date.now() - parsed);
    const minutes = Math.floor(delta / 60_000);
    if (minutes < 1) return "刚刚";
    if (minutes < 60) return `${minutes} 分钟前`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} 小时前`;
    const days = Math.floor(hours / 24);
    return days < 7 ? `${days} 天前` : new Date(parsed).toLocaleDateString("zh-CN");
  }
  return value || "未知时间";
}

function themeLabel(theme: Theme) {
  return theme === "system" ? "跟随系统" : theme === "light" ? "浅色模式" : "深色模式";
}

function themeIcon(theme: Theme) {
  return theme === "system" ? <Monitor size={15} /> : theme === "light" ? <Sun size={15} /> : <Moon size={15} />;
}

function App() {
  return <ClockProvider><MotionConfig reducedMotion="user"><AppShell /></MotionConfig></ClockProvider>;
}

function AppShell() {
  const { data, isFetching, error, refetch } = useQuery({
    queryKey: ["bootstrap"],
    queryFn: ({ signal }) => fetchBootstrap(signal),
    select: normalizeBootstrap,
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const themeOverride = useUIStore((state) => state.theme);
  const collapsed = useUIStore((state) => state.collapsed);
  const mobileMenuOpen = useUIStore((state) => state.mobileMenuOpen);
  const setMobileMenuOpen = useUIStore((state) => state.setMobileMenuOpen);
  const isMobile = useMediaQuery("(max-width: 980px)");
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)");
  const reducedMotion = useReducedMotion();
  const theme = themeOverride ?? data?.settings.appearance?.theme ?? "system";
  const resolvedTheme = theme === "system" ? (systemDark ? "dark" : "light") : theme;

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolvedTheme === "dark" ? "#0b0e14" : "#f2f4f8");
  }, [resolvedTheme]);

  useEffect(() => {
    document.title = data?.brand.name || "KitonyNav";
  }, [data?.brand.name]);

  useEffect(() => {
    const syncPreferences = (event: StorageEvent) => {
      if (event.key === UI_STORAGE_KEY || event.key === null) void useUIStore.persist.rehydrate();
    };
    window.addEventListener("storage", syncPreferences);
    return () => window.removeEventListener("storage", syncPreferences);
  }, []);

  useEffect(() => {
    if (!isMobile && useUIStore.getState().mobileMenuOpen) setMobileMenuOpen(false);
  }, [isMobile, setMobileMenuOpen]);

  if (!data) {
    return error ? (
      <main className="app-loading" role="alert">
        <div className="app-loading-card">
          <h1>导航加载失败</h1>
          <p>{error.message}</p>
          <button className="primary-button" disabled={isFetching} onClick={() => void refetch()}>
            {isFetching ? "重试中…" : "重新加载"}
          </button>
        </div>
      </main>
    ) : (
      <div className="app-loading" role="status">
        <div className="loading-orb" />
        <span>准备你的导航空间</span>
      </div>
    );
  }

  return (
    <Dialog.Root open={isMobile && mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
      <div className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
        {isMobile ? (
          <Dialog.Portal>
            <Dialog.Overlay className="mobile-scrim" />
            <Dialog.Content asChild>
              {/* 移动端抽屉始终展开完整标签宽度，不受桌面 collapsed 状态影响 */}
              <aside className="sidebar mobile-sidebar">
                <Dialog.Title className="visually-hidden">导航菜单</Dialog.Title>
                <Dialog.Description className="visually-hidden">选择页面或收藏夹，按 Escape 关闭导航。</Dialog.Description>
                <Sidebar data={data} mobile />
              </aside>
            </Dialog.Content>
          </Dialog.Portal>
        ) : (
          <motion.aside
            className="sidebar"
            initial={false}
            animate={{ width: collapsed ? 76 : 256 }}
            transition={reducedMotion ? { duration: 0 } : sidebarTransition}
          >
            <Sidebar data={data} />
          </motion.aside>
        )}
        <div className="workspace">
          <TopBar data={data} resolvedTheme={resolvedTheme} />
          {error && (
            <div className="feedback-banner error" role="alert">
              <CircleAlert size={16} />
              <span>同步失败，正在显示上次成功的数据：{error.message}</span>
              <button
                type="button"
                className="icon-button subtle feedback-close-btn"
                disabled={isFetching}
                onClick={() => void refetch()}
                aria-label="重试同步"
                title="重试同步"
              >
                <RefreshCw size={16} className={isFetching ? "spin" : ""} />
              </button>
            </div>
          )}
          <Routes>
            <Route path="/" element={<HomePage data={data} />} />
            <Route path="/updates" element={<Suspense fallback={routeFallback}><UpdatesPage data={data} /></Suspense>} />
            <Route path="/admin" element={<Suspense fallback={routeFallback}><AdminPage data={data} /></Suspense>} />
            <Route path="*" element={<HomePage data={data} />} />
          </Routes>
        </div>
      </div>
    </Dialog.Root>
  );
}

const sidebarTransition = {
  duration: 0.28,
  ease: [0.22, 1, 0.36, 1] as const,
};

const labelTransition = (collapsed: boolean, delay = 0, reducedMotion = false) => ({
  duration: reducedMotion ? 0 : collapsed ? 0.12 : 0.2,
  delay: reducedMotion || collapsed ? 0 : 0.03 + delay,
  ease: collapsed ? ("easeIn" as const) : ([0.22, 1, 0.36, 1] as const),
});

const labelAnim = (collapsed: boolean) => ({
  opacity: collapsed ? 0 : 1,
  x: collapsed ? -8 : 0,
});

function Sidebar({ data, mobile = false }: { data: BootstrapData; mobile?: boolean }) {
  const storeCollapsed = useUIStore((state) => state.collapsed);
  const setCollapsed = useUIStore((state) => state.setCollapsed);
  const reducedMotion = !!useReducedMotion();
  // 移动端抽屉强制不折叠
  const collapsed = mobile ? false : storeCollapsed;

  return (
    <div className="sidebar-inner">
      <div className="brand-lockup">
        <div className="sidebar-icon-slot">
          <div className="brand-mark"><img src="/favicon.svg" alt="" width="36" height="36" /></div>
        </div>
        <motion.div
          className="sidebar-text-slot"
          initial={false}
          animate={labelAnim(collapsed)}
          transition={labelTransition(collapsed, 0, reducedMotion)}
        >
          <div className="brand-name">{data.brand.name || "KitonyNav"}</div>
        </motion.div>
      </div>
      {mobile && (
        <Dialog.Close asChild>
          <button type="button" className="mobile-close icon-button" aria-label="关闭导航">
            <X size={20} />
          </button>
        </Dialog.Close>
      )}
      <nav className="primary-nav" aria-label="主导航">
        <NavItem to="/" icon={<House size={19} strokeWidth={1.75} />} label="首页" collapsed={collapsed} exact index={0} />
        <NavItem to="/updates" icon={<MessageCircle size={19} strokeWidth={1.75} />} label="动态" collapsed={collapsed} index={1} />
        <NavItem to="/admin" icon={<Settings2 size={19} strokeWidth={1.75} />} label="设置" collapsed={collapsed} index={2} />
      </nav>
      <div className="sidebar-rule" />
      {!collapsed && <div className="sidebar-section-label">分类大纲</div>}
      <CategoryOutline categories={data.categories} collapsed={collapsed} />
      <div className="sidebar-spacer" />
      {!mobile && (
        <div className="sidebar-footer">
          <button
            type="button"
            className="collapse-row nav-row"
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? "展开侧栏" : "收起侧栏"}
            aria-label={collapsed ? "展开侧栏" : "收起侧栏"}
          >
            <span className="sidebar-icon-slot">
              {collapsed ? <PanelLeftOpen size={18} strokeWidth={1.75} /> : <PanelLeftClose size={18} strokeWidth={1.75} />}
            </span>
            <motion.span
              className="sidebar-text-slot nav-row-label"
              initial={false}
              animate={labelAnim(collapsed)}
              transition={labelTransition(collapsed, 0.08, reducedMotion)}
            >
              收起侧栏
            </motion.span>
          </button>
        </div>
      )}
    </div>
  );
}

function NavItem({
  to,
  icon,
  label,
  collapsed,
  exact,
  index = 0,
}: {
  to: string;
  icon: ReactNode;
  label: string;
  collapsed: boolean;
  exact?: boolean;
  index?: number;
}) {
  const setMobileMenuOpen = useUIStore((state) => state.setMobileMenuOpen);
  const reducedMotion = !!useReducedMotion();
  return (
    <NavLink
      to={to}
      end={exact}
      onClick={() => setMobileMenuOpen(false)}
      className={({ isActive }) => `nav-row ${isActive ? "active" : ""}`}
      title={collapsed ? label : undefined}
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layout="position"
              layoutId="sidebar-nav-active-pill"
              className="nav-pill-active"
              transition={{ type: "spring", bounce: 0.12, duration: 0.32 }}
            />
          )}
          <span className="sidebar-icon-slot">{icon}</span>
          <motion.span
            className="sidebar-text-slot nav-row-label"
            initial={false}
            animate={labelAnim(collapsed)}
            transition={labelTransition(collapsed, 0.02 + index * 0.02, reducedMotion)}
          >
            {label}
          </motion.span>
        </>
      )}
    </NavLink>
  );
}

function TopBar({ data, resolvedTheme }: { data: BootstrapData; resolvedTheme: "light" | "dark" }) {
  const location = useLocation();
  const appearance = data.settings.appearance ?? defaultAppearance;
  const theme = useUIStore((state) => state.theme) ?? appearance.theme;
  const setTheme = useUIStore((state) => state.setTheme);
  // 主页（含通配回退）由首屏指挥舱承载时钟与天气，顶栏去重仅保留主题切换
  const isHomeRoute = location.pathname !== "/updates" && location.pathname !== "/admin";

  return (
    <header className={`topbar ${isHomeRoute ? "topbar-home" : ""}`}>
      <Dialog.Trigger asChild>
        <button type="button" className="mobile-menu-button icon-button" aria-label="打开导航">
          <Menu size={20} />
        </button>
      </Dialog.Trigger>
      <div className={`topbar-meta ${isHomeRoute ? "topbar-meta-minimal" : ""}`}>
        {!isHomeRoute && (
          <>
            <WeatherWidget fallbackCity={data.settings.weatherLocation} variant="topbar" />
            <span className="topbar-divider" />
            <ClockDateWidget appearance={appearance} timezone={data.settings.timezone} variant="topbar" />
            <span className="topbar-divider" />
          </>
        )}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="topbar-theme"
              aria-label={`主题设置，当前${themeLabel(theme)}`}
              title="选择主题"
            >
              {resolvedTheme === "dark" ? <Moon size={17} /> : <Sun size={17} />}
              <span>{themeLabel(theme)}</span>
              <ChevronDown size={14} />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="theme-menu" align="end" sideOffset={8} collisionPadding={12}>
              <DropdownMenu.RadioGroup value={theme} onValueChange={(value) => setTheme(value as Theme)} aria-label="选择主题">
                {(["system", "light", "dark"] as const).map((value) => (
                  <DropdownMenu.RadioItem className="theme-menu-item" value={value} key={value}>
                    <span className="theme-menu-item-label">
                      {themeIcon(value)}
                      <span>{themeLabel(value)}</span>
                    </span>
                    <DropdownMenu.ItemIndicator><Check size={15} /></DropdownMenu.ItemIndicator>
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}

function HomePage({ data }: { data: BootstrapData }) {
  const query = useUIStore((state) => state.searchQuery);
  const setQuery = useUIStore((state) => state.setSearchQuery);
  const deferredQuery = useDeferredValue(query);
  const [engine, setEngine] = useState(() => resolveEngine(data.settings.defaultEngine));
  const visibleLinks = useMemo(() => directoryCategories(data.categories).flatMap((category) => category.links), [data.categories]);
  useDeviceConnectivity(visibleLinks, data.services);
  const visibleCategories = useMemo(() => directoryCategories(data.categories, deferredQuery), [data.categories, deferredQuery]);
  useCategoryOutline(visibleCategories);

  const appearance = data.settings.appearance ?? defaultAppearance;
  const matchedLinkCount = useMemo(
    () => visibleCategories.reduce((count, item) => count + item.links.length, 0),
    [visibleCategories],
  );

  const openSearch = () => {
    if (query.trim()) window.open(buildSearchUrl(engine, query), "_blank", "noopener,noreferrer");
  };

  return (
    <motion.main
      className="home-page route-page-container"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* 第 1 视线焦点：大气指挥舱首屏 (时钟历法 + 实时气象 + 旗舰搜索坞) */}
      <section className="hero-command-deck" aria-label="门户概览与搜索">
        <div className="hero-bento-row">
          <div className="hero-card hero-clock-card">
            <div className="hero-brand-header">
              <h1 className="hero-brand-title">{data.brand.name || "KitonyNav"}</h1>
              {data.brand.description && <p className="hero-brand-desc">{data.brand.description}</p>}
            </div>
            <ClockDateWidget appearance={appearance} timezone={data.settings.timezone} variant="hero" />
          </div>
          <div className="hero-card hero-weather-card">
            <WeatherWidget fallbackCity={data.settings.weatherLocation} variant="hero" />
          </div>
        </div>
        <SearchBar
          query={query}
          onChange={setQuery}
          engine={engine}
          onEngineChange={setEngine}
          onSearch={openSearch}
          resultCount={deferredQuery.trim() ? matchedLinkCount : undefined}
        />
      </section>

      {/* 第 2 视线焦点：非对称工作舞台（主目录 + 基于工作区宽度的互补副舱） */}
      <div className="home-stage">
        <div className="home-main">
          <div className="directory-list">
            {deferredQuery.trim() && visibleCategories.length === 0 ? (
              <div className="empty-search-state" role="status">
                <div className="empty-search-icon"><Search size={22} /></div>
                <h3>未找到与“{deferredQuery}”相关的链接</h3>
                <p>可以更换关键词，或直接使用外部搜索引擎查找</p>
                <div className="empty-search-actions">
                  <button type="button" className="quiet-button" onClick={() => setQuery("")}>清空输入</button>
                  <button type="button" className="primary-button" onClick={openSearch}>使用 {engine} 搜索</button>
                </div>
              </div>
            ) : visibleCategories.length === 0 ? (
              <div className="empty-search-state" role="status">
                <h3>暂无可显示的分类</h3>
                <p>前往设置中添加收藏夹与常用链接。</p>
                <div className="empty-search-actions">
                  <NavLink to="/admin" className="primary-button">前往设置</NavLink>
                </div>
              </div>
            ) : (
              visibleCategories.map((category) => <CategorySection category={category} key={category.id} />)
            )}
          </div>

          {/* 窄工作区（W < 830px）自动沉底的双副舱 */}
          <div className="bottom-panels">
            <StatusPanel services={data.services} compact />
            <UpdatesPanel updates={data.updates} compact />
          </div>

          <NetworkPanel />
          <div data-outline-end className="directory-end" aria-hidden="true" />
        </div>

        <aside className="home-rail" aria-label="服务状态与最近动态">
          <StatusPanel services={data.services} />
          <UpdatesPanel updates={data.updates} />
        </aside>
      </div>
    </motion.main>
  );
}

const ServiceStatusRow = memo(function ServiceStatusRow({
  service,
}: {
  service: ServiceStatus;
}) {
  const result = useConnectivity(connectivityKey.service(service.id)) ?? CHECKING_RESULT;
  // 未配置 http(s) 检测地址的服务不会进入测速队列，直接给出原因而不是停在“检测中”。
  const unconfigured = !/^https?:\/\//i.test(service.target?.trim() ?? "");
  const display = useMemo(() => formatConnectivity(result), [result]);

  let dotClass = "unknown";
  let labelText = "无法确认";

  if (unconfigured) {
    dotClass = "unknown";
    labelText = "未配置检测地址";
  } else if (display.state === "reachable") {
    dotClass = "online";
    labelText = "正常";
  } else if (display.state === "unreachable") {
    dotClass = "offline";
    labelText = "离线";
  } else if (display.state === "checking") {
    dotClass = "checking";
    labelText = "检测中";
  } else if (display.state === "stale") {
    dotClass = "unknown";
    labelText = display.text;
  } else {
    dotClass = "unknown";
    labelText = result.reasonCode === "browser-restricted"
      ? "浏览器受限"
      : typeof result.reason === "string" && result.reason.trim()
        ? result.reason
        : "无法确认";
  }

  return (
    <div className={`status-row ${dotClass === "offline" ? "is-offline" : ""} status-${dotClass}`}>
      <div className="status-row-main">
        <span className={`status-dot ${dotClass}`} aria-hidden="true" />
        <span className="status-name" title={service.name}>{service.name}</span>
        <span className={`status-label status-chip ${dotClass}`}>{labelText}</span>
      </div>
      <div className="status-row-sub">
        <span
          className={`status-meta-item connectivity-label ${display.level ?? display.state}`}
          title={display.title}
        >
          {unconfigured ? "未配置浏览器检测地址" : display.text}
        </span>
      </div>
    </div>
  );
});

function StatusPanel({ services, compact = false }: { services: BootstrapData["services"]; compact?: boolean }) {
  const enabledServices = services.filter((service) => service.enabled !== false).slice(0, compact ? 4 : 5);
  return (
    <section className={`rail-panel status-panel ${compact ? "compact-panel" : ""}`}>
      <div className="panel-heading">
        <div>
          <span className="panel-kicker"><Activity size={14} aria-hidden="true" /> 服务状态</span>
          {!compact && <h3>你关注的服务</h3>}
        </div>
      </div>
      {enabledServices.length > 0 ? (
        <div className="status-list">
          {enabledServices.map((service) => (
            <ServiceStatusRow key={service.id} service={service} />
          ))}
        </div>
      ) : (
        <p className="panel-empty">当前没有已启用的关注服务，可在设置中配置。</p>
      )}
    </section>
  );
}

function UpdatesPanel({ updates, compact = false }: { updates: UpdateItem[]; compact?: boolean }) {
  const items = updates.slice(0, compact ? 4 : 5);
  return (
    <section className={`rail-panel updates-panel ${compact ? "compact-panel" : ""}`}>
      <div className="panel-heading">
        <div>
          <span className="panel-kicker"><Rss size={14} aria-hidden="true" /> 最近动态</span>
          {!compact && <h3>订阅源正在更新</h3>}
        </div>
        <NavLink to="/updates" className="panel-action" title="查看全部动态" aria-label="查看全部动态">
          <ChevronRight size={17} />
        </NavLink>
      </div>
      {items.length > 0 ? (
        <div className="update-list">
          {items.map((item) => (
            <a className="update-row" href={item.url} target="_blank" rel="noreferrer" key={item.id}>
              <span className={`source-dot ${item.source.toLowerCase()}`} aria-hidden="true" />
              <span className="update-title">{item.title}</span>
              <time>{relativeTime(item.time)}</time>
            </a>
          ))}
        </div>
      ) : (
        <p className="panel-empty">暂无缓存动态，可在设置中添加订阅源。</p>
      )}
      <NavLink className="panel-link" to="/updates">查看更多动态 <ArrowUpRight size={14} /></NavLink>
    </section>
  );
}

export { App };

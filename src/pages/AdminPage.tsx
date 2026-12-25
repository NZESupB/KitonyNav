import { useEffect, useId, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Tabs } from "radix-ui";
import {
  Activity,
  Check,
  CircleAlert,
  LayoutGrid,
  Link2,
  LogIn,
  LogOut,
  RefreshCw,
  Rss,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { fetchSession, login, logout } from "../api";
import type { BootstrapData } from "../data";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { CategoriesTab } from "./admin/CategoriesTab";
import { LinksTab } from "./admin/LinksTab";
import { ServicesTab } from "./admin/ServicesTab";
import { SubscriptionsTab } from "./admin/SubscriptionsTab";
import { SettingsPanel } from "./admin/SettingsPanel";
import type { AdminFeedback } from "./admin/types";

type AdminTabId = "categories" | "links" | "services" | "subscriptions" | "settings";

export default function AdminPage({ data }: { data: BootstrapData }) {
  const queryClient = useQueryClient();
  const passwordId = useId();
  const session = useQuery({ queryKey: ["session"], queryFn: fetchSession, staleTime: 10_000 });
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [tab, setTab] = useState<AdminTabId>("categories");
  const tabsListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scrollActiveTab = () => {
      const activeEl = tabsListRef.current?.querySelector<HTMLElement>('[data-state="active"]');
      activeEl?.scrollIntoView?.({ inline: "nearest", block: "nearest" });
    };
    scrollActiveTab();
    window.addEventListener("resize", scrollActiveTab);
    return () => window.removeEventListener("resize", scrollActiveTab);
  }, [tab]);
  const [feedback, setFeedback] = useState<AdminFeedback | null>(null);
  const [tabDirty, setTabDirty] = useState(false);
  const [pendingTab, setPendingTab] = useState<AdminTabId | null>(null);

  // 成功提示自动温和淡出，错误提示保持到用户关闭或被覆盖
  useEffect(() => {
    if (feedback?.kind !== "success") return;
    const timer = setTimeout(() => setFeedback(null), 4500);
    return () => clearTimeout(timer);
  }, [feedback]);

  const loginMutation = useMutation({
    mutationFn: () => login(password),
    onSuccess: () => {
      setPassword("");
      setLoginError("");
      void queryClient.invalidateQueries({ queryKey: ["session"] });
    },
    onError: (error: Error) => setLoginError(error.message || "登录失败，请检查密码"),
  });

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      setTabDirty(false);
      setFeedback(null);
      void queryClient.invalidateQueries({ queryKey: ["session"] });
    },
    onError: (error: Error) => {
      setFeedback({ kind: "error", message: error.message || "退出登录失败" });
    },
  });

  const requestTabChange = (next: AdminTabId) => {
    if (next === tab) return;
    if (tabDirty) {
      setPendingTab(next);
      return;
    }
    setTab(next);
  };

  return (
    <motion.main
      className="page-content admin-page route-page-container"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="page-heading">
        <div>
          <span className="eyebrow">管理控制台</span>
          <h1>设置</h1>
          <p>内容保存后立即生效；服务测速与订阅源按配置自动更新。</p>
        </div>
        <div className={`admin-status ${session.data?.authenticated ? "" : "is-locked"}`}>
          {session.data?.authenticated ? (
            <>
              <ShieldCheck size={16} aria-hidden="true" /> 已登录
            </>
          ) : (
            <>
              <LogIn size={16} aria-hidden="true" /> 需要登录
            </>
          )}
        </div>
      </div>

      {session.error && (
        <div className="settings-error" role="alert">
          <span>无法确认登录状态：{session.error.message}</span>
          <button
            type="button"
            className="quiet-button"
            disabled={session.isFetching}
            onClick={() => void session.refetch()}
          >
            <RefreshCw size={14} className={session.isFetching ? "spin" : ""} /> 重试
          </button>
        </div>
      )}

      {!session.data?.authenticated && !session.error && (
        <form
          className="admin-login"
          onSubmit={(event) => {
            event.preventDefault();
            if (password && !loginMutation.isPending) loginMutation.mutate();
          }}
        >
          <div>
            <span className="eyebrow">管理员访问</span>
            <h2>登录后编辑导航</h2>
            <p>公开页面无需登录，仅在修改分类、链接、服务、订阅与外观时需要管理员会话。</p>
          </div>
          <div className="admin-login-field">
            <label htmlFor={passwordId}>管理员密码</label>
            <div className="admin-login-input-row">
              <input
                id={passwordId}
                type="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (loginError) setLoginError("");
                }}
                placeholder="输入管理员密码"
                autoComplete="current-password"
              />
              <button
                className="primary-button"
                type="submit"
                disabled={!password || loginMutation.isPending}
                aria-busy={loginMutation.isPending}
              >
                <span className="btn-async-slot">
                  <span data-hidden={loginMutation.isPending ? "true" : undefined} aria-hidden={loginMutation.isPending}>
                    <LogIn size={16} aria-hidden="true" /> 登录
                  </span>
                  <span data-hidden={!loginMutation.isPending ? "true" : undefined} aria-hidden={!loginMutation.isPending}>
                    登录中…
                  </span>
                </span>
              </button>
            </div>
          </div>
          {loginError && (
            <p className="login-error" role="alert">
              {loginError}
            </p>
          )}
        </form>
      )}

      {session.data?.authenticated && (
        <div className="admin-account-bar">
          <span>
            <Check size={16} aria-hidden="true" /> 当前会话有效，修改会直接写入 SQLite
          </span>
          <button
            type="button"
            className="quiet-button"
            disabled={logoutMutation.isPending}
            onClick={() => logoutMutation.mutate()}
          >
            <LogOut size={15} aria-hidden="true" /> {logoutMutation.isPending ? "退出中…" : "退出登录"}
          </button>
        </div>
      )}

      {session.data?.authenticated && (
        <Tabs.Root value={tab} onValueChange={(value) => requestTabChange(value as AdminTabId)}>
          <Tabs.List ref={tabsListRef} className="admin-tabs" aria-label="管理分区">
            {[
              { id: "categories" as const, label: "分类", icon: <LayoutGrid size={16} aria-hidden="true" /> },
              { id: "links" as const, label: "链接", icon: <Link2 size={16} aria-hidden="true" /> },
              { id: "services" as const, label: "服务状态", icon: <Activity size={16} aria-hidden="true" /> },
              { id: "subscriptions" as const, label: "动态订阅", icon: <Rss size={16} aria-hidden="true" /> },
              { id: "settings" as const, label: "外观", icon: <SlidersHorizontal size={16} aria-hidden="true" /> },
            ].map((item) => (
              <Tabs.Trigger
                value={item.id}
                className={tab === item.id ? "active" : ""}
                key={item.id}
              >
                {tab === item.id && (
                  <motion.span
                    layoutId="active-admin-tab"
                    className="tab-pill-active"
                    transition={{ type: "spring", bounce: 0.14, duration: 0.32 }}
                  />
                )}
                {item.icon}
                <span>{item.label}</span>
              </Tabs.Trigger>
            ))}
          </Tabs.List>

          {feedback && (
            <div
              className={`feedback-banner ${feedback.kind}`}
              role={feedback.kind === "error" ? "alert" : "status"}
            >
              {feedback.kind === "error" ? <CircleAlert size={16} /> : <Check size={16} />}
              <span>{feedback.message}</span>
              <button
                type="button"
                className="icon-button subtle feedback-close-btn"
                onClick={() => setFeedback(null)}
                aria-label="关闭提示"
              >
                <X size={16} />
              </button>
            </div>
          )}

          <Tabs.Content value={tab}>
            {tab === "categories" && (
              <CategoriesTab data={data} onFeedback={setFeedback} onDirtyChange={setTabDirty} />
            )}
            {tab === "links" && (
              <LinksTab data={data} onFeedback={setFeedback} onDirtyChange={setTabDirty} />
            )}
            {tab === "services" && (
              <ServicesTab data={data} onFeedback={setFeedback} onDirtyChange={setTabDirty} />
            )}
            {tab === "subscriptions" && (
              <SubscriptionsTab data={data} onFeedback={setFeedback} onDirtyChange={setTabDirty} />
            )}
            {tab === "settings" && (
              <SettingsPanel data={data} onFeedback={setFeedback} onDirtyChange={setTabDirty} />
            )}
          </Tabs.Content>
        </Tabs.Root>
      )}

      <ConfirmDialog
        open={pendingTab !== null}
        onOpenChange={(open) => {
          if (!open) setPendingTab(null);
        }}
        title="放弃当前未保存的修改？"
        description="切换管理分区会清空当前表单中尚未保存的草稿内容。"
        confirmLabel="放弃修改"
        cancelLabel="继续编辑"
        tone="default"
        onConfirm={() => {
          if (pendingTab) {
            setTabDirty(false);
            setTab(pendingTab);
            setPendingTab(null);
          }
        }}
      />
    </motion.main>
  );
}

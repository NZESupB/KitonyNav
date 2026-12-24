import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, CircleAlert, Edit3, Plus, RefreshCw, Trash2 } from "lucide-react";
import {
  createSubscription,
  deleteSubscription,
  refreshSubscription,
  updateSubscription,
} from "../../api";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { TactileSwitch } from "../../components/ui/TactileSwitch";
import { FormControlsDisabled, ThemedSelect } from "../../components/ui/ThemedSelect";
import { useSaveMutation } from "../../hooks/use-save-mutation";
import type { BootstrapData, Subscription } from "../../data";
import {
  emptySubscriptionDraft,
  type AdminFeedback,
  type SubscriptionDraft,
} from "./types";

function subscriptionToDraft(item: Subscription | null): SubscriptionDraft {
  if (!item) return emptySubscriptionDraft;
  return {
    type: item.type,
    name: item.name,
    url: item.url,
    enabled: item.enabled,
    intervalSeconds: String(item.intervalSeconds || 900),
  };
}

function isSameDraft(a: SubscriptionDraft, b: SubscriptionDraft) {
  return (
    a.type === b.type &&
    a.name === b.name &&
    a.url === b.url &&
    a.enabled === b.enabled &&
    a.intervalSeconds === b.intervalSeconds
  );
}

function formatCheckedAt(value?: string) {
  if (!value) return "尚无检查记录";
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return `上次检查：${value}`;
  return `上次检查：${new Date(parsed).toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })}`;
}

function SubscriptionForm({
  editing,
  draft,
  saving,
  localFeedback,
  onChange,
  onSubmit,
  onCancel,
  onBack,
}: {
  editing: Subscription | null;
  draft: SubscriptionDraft;
  saving: boolean;
  localFeedback: AdminFeedback | null;
  onChange: (patch: Partial<SubscriptionDraft>) => void;
  onSubmit: () => void;
  onCancel: () => void;
  onBack: () => void;
}) {
  return (
    <section className="editor-panel">
      <button type="button" className="quiet-button editor-back-btn" onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" /> 返回列表
      </button>
      <div className="section-title">
        <div>
          <span className="eyebrow">{editing ? "编辑订阅" : "新建订阅"}</span>
          <h2>{editing ? editing.name : "添加关注内容"}</h2>
        </div>
      </div>
      <label>
        类型
        <ThemedSelect
          aria-label="类型"
          value={draft.type}
          onValueChange={(value) => onChange({ type: value as Subscription["type"] })}
          options={[
            { value: "rss", label: "RSS / Atom" },
            { value: "github", label: "GitHub Releases" },
            { value: "youtube", label: "YouTube 频道" },
          ]}
        />
      </label>
      <label>
        名称
        <input
          value={draft.name}
          onChange={(event) => onChange({ name: event.target.value })}
          placeholder="例如：少数派"
        />
      </label>
      <label>
        {draft.type === "github" ? "仓库（owner/repo）" : "Feed 地址"}
        <input
          value={draft.url}
          onChange={(event) => onChange({ url: event.target.value })}
          placeholder={
            draft.type === "github"
              ? "facebook/react"
              : draft.type === "youtube"
                ? "https://www.youtube.com/feeds/videos.xml?channel_id=..."
                : "https://example.com/feed.xml"
          }
          inputMode="url"
        />
      </label>
      <label>
        刷新间隔（秒）
        <input
          value={draft.intervalSeconds}
          onChange={(event) => onChange({ intervalSeconds: event.target.value })}
          inputMode="numeric"
        />
        <small className="form-help">留空、0 或无效数值将按默认 900 秒保存</small>
      </label>
      <TactileSwitch
        label="在最近动态中显示"
        description="开启后该订阅抓取的条目会展示在主页动态副舱与动态页"
        checked={draft.enabled}
        onCheckedChange={(checked) => onChange({ enabled: checked })}
      />
      {localFeedback && (
        <div
          className={`editor-inline-feedback ${localFeedback.kind}`}
          role={localFeedback.kind === "error" ? "alert" : "status"}
        >
          {localFeedback.kind === "error" ? <CircleAlert size={15} /> : <Check size={15} />}
          <span>{localFeedback.message}</span>
        </div>
      )}
      <div className="form-actions">
        <button type="button" className="quiet-button" onClick={onCancel}>
          取消
        </button>
        <button
          type="button"
          className="primary-button"
          onClick={onSubmit}
          disabled={!draft.name.trim() || !draft.url.trim() || saving}
        >
          <span className="btn-async-slot">
            <span data-hidden={saving ? "true" : undefined} aria-hidden={saving}>
              <Check size={16} aria-hidden="true" /> 保存订阅
            </span>
            <span data-hidden={!saving ? "true" : undefined} aria-hidden={!saving}>保存中…</span>
          </span>
        </button>
      </div>
    </section>
  );
}

export function SubscriptionsTab({
  data,
  onFeedback,
  onDirtyChange,
}: {
  data: BootstrapData;
  onFeedback: (feedback: AdminFeedback) => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const subscriptions = useMemo(() => data.subscriptions ?? [], [data.subscriptions]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<SubscriptionDraft>(emptySubscriptionDraft);
  const [mobileView, setMobileView] = useState<"list" | "editor">("list");
  const [localFeedback, setLocalFeedback] = useState<AdminFeedback | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Subscription | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [refreshingId, setRefreshingId] = useState<number | null>(null);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const editing = useMemo(
    () => (editingId !== null ? subscriptions.find((s) => s.id === editingId) ?? null : null),
    [subscriptions, editingId],
  );

  const baseline = useMemo(() => subscriptionToDraft(editing), [editing]);
  const dirty = !isSameDraft(draft, baseline);

  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  const reset = () => {
    setEditingId(null);
    setDraft(emptySubscriptionDraft);
    setLocalFeedback(null);
    setMobileView("list");
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["bootstrap"] });

  const mutation = useSaveMutation(
    createSubscription,
    updateSubscription,
    () => {
      const fb: AdminFeedback = { kind: "success", message: "订阅已保存" };
      onFeedback(fb);
      setLocalFeedback(fb);
      setEditingId(null);
      setDraft(emptySubscriptionDraft);
      setMobileView("list");
      void refresh();
    },
    (error) => {
      const fb: AdminFeedback = { kind: "error", message: error.message || "订阅保存失败" };
      onFeedback(fb);
      setLocalFeedback(fb);
    },
  );

  const deleteMut = useMutation({
    mutationFn: deleteSubscription,
    onSuccess: (_result, deletedId) => {
      onFeedback({ kind: "success", message: "订阅已删除" });
      if (editingId === deletedId) {
        setEditingId(null);
        setDraft(emptySubscriptionDraft);
        setMobileView("list");
      }
      setDeleteTarget(null);
      setDeleteError("");
      void refresh();
    },
    onError: (error: Error) => {
      const msg = error.message || "删除失败";
      setDeleteError(msg);
      onFeedback({ kind: "error", message: msg });
    },
  });

  const refreshMut = useMutation({
    mutationFn: refreshSubscription,
    onMutate: (id) => setRefreshingId(id),
    onSuccess: () => {
      onFeedback({ kind: "success", message: "订阅已刷新" });
      void refresh();
    },
    onError: (error: Error) => onFeedback({ kind: "error", message: error.message || "订阅刷新失败" }),
    onSettled: () => setRefreshingId(null),
  });

  const busy = mutation.isPending || deleteMut.isPending || refreshMut.isPending;

  const runGuarded = (action: () => void) => {
    if (dirty) {
      setPendingAction(() => action);
    } else {
      action();
    }
  };

  const startCreate = () =>
    runGuarded(() => {
      setEditingId(null);
      setDraft(emptySubscriptionDraft);
      setLocalFeedback(null);
      setMobileView("editor");
    });

  const startEdit = (item: Subscription) =>
    runGuarded(() => {
      setEditingId(item.id);
      setDraft(subscriptionToDraft(item));
      setLocalFeedback(null);
      setMobileView("editor");
    });

  return (
    <FormControlsDisabled.Provider value={busy}>
      <fieldset className="admin-fields" disabled={busy} aria-busy={busy}>
        <div className="admin-grid" data-mobile-view={mobileView}>
          <section className="admin-section">
            <div className="section-title">
              <div>
                <span className="eyebrow">关注内容</span>
                <h2>动态订阅（{subscriptions.length}）</h2>
              </div>
              <button type="button" className="primary-button" onClick={startCreate}>
                <Plus size={16} aria-hidden="true" /> 新增订阅
              </button>
            </div>
            {subscriptions.length > 0 ? (
              <div className="admin-list">
                {subscriptions.map((item) => (
                  <div
                    className={`admin-list-row ${editingId === item.id ? "is-selected" : ""}`}
                    key={item.id}
                  >
                    <span className={`source-dot ${item.type}`} aria-hidden="true" />
                    <span className="admin-item-copy">
                      <strong>{item.name}</strong>
                      <small>
                        {item.type.toUpperCase()} · {item.itemCount ?? 0} 条缓存 · {formatCheckedAt(item.lastCheckedAt)}
                        {!item.enabled ? " · 已隐藏" : ""}
                      </small>
                      <small>{item.url}</small>
                      {item.lastError && <span className="admin-item-error">最近错误：{item.lastError}</span>}
                    </span>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="icon-button subtle"
                        onClick={() => refreshMut.mutate(item.id)}
                        title={`立即刷新 ${item.name}`}
                        aria-label={`立即刷新 ${item.name}`}
                      >
                        <RefreshCw size={16} className={refreshingId === item.id ? "spin" : ""} />
                      </button>
                      <button
                        type="button"
                        className="icon-button subtle"
                        onClick={() => startEdit(item)}
                        title={`编辑 ${item.name}`}
                        aria-label={`编辑 ${item.name}`}
                      >
                        <Edit3 size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-button subtle danger"
                        onClick={() => {
                          setDeleteError("");
                          setDeleteTarget(item);
                        }}
                        title={`删除 ${item.name}`}
                        aria-label={`删除 ${item.name}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="panel-empty">还没有订阅源，点击右上角添加 RSS、GitHub Releases 或 YouTube 频道。</p>
            )}
          </section>
          <SubscriptionForm
            editing={editing}
            draft={draft}
            saving={mutation.isPending}
            localFeedback={localFeedback}
            onChange={(patch) => {
              setLocalFeedback(null);
              setDraft((prev) => ({ ...prev, ...patch }));
            }}
            onSubmit={() =>
              mutation.save(editing?.id, {
                type: draft.type,
                name: draft.name,
                url: draft.url,
                enabled: draft.enabled,
                intervalSeconds: Number(draft.intervalSeconds) || 900,
              })
            }
            onCancel={() => runGuarded(reset)}
            onBack={() => runGuarded(reset)}
          />
        </div>
      </fieldset>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
            setDeleteError("");
          }
        }}
        title={deleteTarget ? `删除「${deleteTarget.name}」订阅？` : "删除订阅？"}
        description={
          deleteTarget && typeof deleteTarget.itemCount === "number"
            ? `删除此订阅将同时清理关联的 ${deleteTarget.itemCount} 条缓存动态，此操作不可撤销。`
            : "删除此订阅将同时清理关联缓存动态，此操作不可撤销。"
        }
        confirmLabel="删除订阅"
        tone="danger"
        pending={deleteMut.isPending}
        error={deleteError}
        onConfirm={() => {
          if (deleteTarget) deleteMut.mutate(deleteTarget.id);
        }}
      />

      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null);
        }}
        title="放弃当前未保存的修改？"
        description="继续操作将清空当前订阅表单中尚未保存的内容。"
        confirmLabel="放弃修改"
        cancelLabel="继续编辑"
        tone="default"
        onConfirm={() => {
          const action = pendingAction;
          setPendingAction(null);
          action?.();
        }}
      />
    </FormControlsDisabled.Provider>
  );
}

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, CircleAlert, Edit3, Plus, Trash2 } from "lucide-react";
import { createService, deleteService, updateService } from "../../api";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { TactileSwitch } from "../../components/ui/TactileSwitch";
import { FormControlsDisabled } from "../../components/ui/ThemedSelect";
import { useSaveMutation } from "../../hooks/use-save-mutation";
import type { BootstrapData, ServiceStatus } from "../../data";
import {
  emptyServiceDraft,
  type AdminFeedback,
  type ServiceDraft,
} from "./types";

function serviceToDraft(item: ServiceStatus | null): ServiceDraft {
  if (!item) return emptyServiceDraft;
  return {
    name: item.name,
    enabled: item.enabled !== false,
    target: item.target ?? "",
  };
}

function isSameDraft(a: ServiceDraft, b: ServiceDraft) {
  return a.name === b.name && a.enabled === b.enabled && a.target === b.target;
}

function ServiceForm({
  editing,
  draft,
  saving,
  localFeedback,
  onChange,
  onSubmit,
  onCancel,
  onBack,
}: {
  editing: ServiceStatus | null;
  draft: ServiceDraft;
  saving: boolean;
  localFeedback: AdminFeedback | null;
  onChange: (patch: Partial<ServiceDraft>) => void;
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
          <span className="eyebrow">{editing ? "编辑服务" : "新建服务"}</span>
          <h2>{editing ? editing.name : "添加关注服务"}</h2>
        </div>
      </div>
      <label>
        名称
        <input
          value={draft.name}
          onChange={(event) => onChange({ name: event.target.value })}
          placeholder="例如：GitHub"
        />
      </label>
      <label>
        检测地址
        <input
          value={draft.target}
          onChange={(event) => onChange({ target: event.target.value })}
          placeholder="https://status.example.com"
          inputMode="url"
        />
        <small className="form-help">由访问者浏览器定时发起 HTTP(S) 测速，不经过服务器</small>
      </label>
      <TactileSwitch
        label="在主页关注此服务"
        description="开启后将展示在主页服务状态副舱并参与浏览器测速"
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
          disabled={!draft.name.trim() || saving}
        >
          <span className="btn-async-slot">
            <span data-hidden={saving ? "true" : undefined} aria-hidden={saving}>
              <Check size={16} aria-hidden="true" /> 保存服务
            </span>
            <span data-hidden={!saving ? "true" : undefined} aria-hidden={!saving}>保存中…</span>
          </span>
        </button>
      </div>
    </section>
  );
}

export function ServicesTab({
  data,
  onFeedback,
  onDirtyChange,
}: {
  data: BootstrapData;
  onFeedback: (feedback: AdminFeedback) => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<ServiceDraft>(emptyServiceDraft);
  const [mobileView, setMobileView] = useState<"list" | "editor">("list");
  const [localFeedback, setLocalFeedback] = useState<AdminFeedback | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ServiceStatus | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const editing = useMemo(
    () => (editingId !== null ? data.services.find((s) => s.id === editingId) ?? null : null),
    [data.services, editingId],
  );

  const baseline = useMemo(() => serviceToDraft(editing), [editing]);
  const dirty = !isSameDraft(draft, baseline);

  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  const reset = () => {
    setEditingId(null);
    setDraft(emptyServiceDraft);
    setLocalFeedback(null);
    setMobileView("list");
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["bootstrap"] });

  const mutation = useSaveMutation(
    createService,
    updateService,
    () => {
      const fb: AdminFeedback = { kind: "success", message: "服务已保存" };
      onFeedback(fb);
      setLocalFeedback(fb);
      setEditingId(null);
      setDraft(emptyServiceDraft);
      setMobileView("list");
      void refresh();
    },
    (error) => {
      const fb: AdminFeedback = { kind: "error", message: error.message || "服务保存失败" };
      onFeedback(fb);
      setLocalFeedback(fb);
    },
  );

  const deleteMut = useMutation({
    mutationFn: deleteService,
    onSuccess: (_result, deletedId) => {
      onFeedback({ kind: "success", message: "服务已删除" });
      if (editingId === deletedId) {
        setEditingId(null);
        setDraft(emptyServiceDraft);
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

  const busy = mutation.isPending || deleteMut.isPending;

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
      setDraft(emptyServiceDraft);
      setLocalFeedback(null);
      setMobileView("editor");
    });

  const startEdit = (item: ServiceStatus) =>
    runGuarded(() => {
      setEditingId(item.id);
      setDraft(serviceToDraft(item));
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
                <span className="eyebrow">关注清单</span>
                <h2>服务状态（{data.services.length}）</h2>
              </div>
              <button type="button" className="primary-button" onClick={startCreate}>
                <Plus size={16} aria-hidden="true" /> 新增服务
              </button>
            </div>
            {data.services.length > 0 ? (
              <div className="admin-list">
                {data.services.map((item) => {
                  const hasTarget = Boolean(item.target && /^https?:\/\//i.test(item.target.trim()));
                  return (
                    <div
                      className={`admin-list-row ${editingId === item.id ? "is-selected" : ""}`}
                      key={item.id}
                    >
                      <span
                        className={`status-dot ${hasTarget ? "configured" : "unknown"}`}
                        title={hasTarget ? "已配置检测地址" : "未配置检测地址"}
                        aria-hidden="true"
                      />
                      <span className="admin-item-copy">
                        <strong>{item.name}</strong>
                        <small>
                          {hasTarget ? `已配置检测地址 · ${item.target}` : "未配置检测地址"}
                          {item.enabled === false ? " · 未在主页关注" : " · 主页关注中"}
                        </small>
                      </span>
                      <div className="admin-row-actions">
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
                  );
                })}
              </div>
            ) : (
              <p className="panel-empty">还没有关注服务，点击右上角添加需要监测的服务地址。</p>
            )}
          </section>
          <ServiceForm
            editing={editing}
            draft={draft}
            saving={mutation.isPending}
            localFeedback={localFeedback}
            onChange={(patch) => {
              setLocalFeedback(null);
              setDraft((prev) => ({ ...prev, ...patch }));
            }}
            onSubmit={() => mutation.save(editing?.id, draft)}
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
        title={deleteTarget ? `删除「${deleteTarget.name}」服务？` : "删除服务？"}
        description="删除后该服务将从主页服务状态副舱移除，此操作不可撤销。"
        confirmLabel="删除服务"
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
        description="继续操作将清空当前服务表单中尚未保存的内容。"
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

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, CircleAlert, Edit3, Plus, Trash2 } from "lucide-react";
import { createCategory, deleteCategory, updateCategory } from "../../api";
import { ItemIcon } from "../../components/icons/ItemIcon";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { FormControlsDisabled } from "../../components/ui/ThemedSelect";
import { useSaveMutation } from "../../hooks/use-save-mutation";
import type { BootstrapData, Category } from "../../data";
import { IconFields } from "./IconFields";
import {
  emptyCategoryDraft,
  type AdminFeedback,
  type CategoryDraft,
} from "./types";

function categoryToDraft(category: Category | null): CategoryDraft {
  if (!category) return emptyCategoryDraft;
  return {
    name: category.name,
    description: category.description,
    icon: category.icon,
    iconKind: category.iconKind ?? "builtin",
    iconUrl: category.iconUrl ?? "",
  };
}

function isSameDraft(a: CategoryDraft, b: CategoryDraft) {
  return (
    a.name === b.name &&
    a.description === b.description &&
    a.icon === b.icon &&
    a.iconKind === b.iconKind &&
    a.iconUrl === b.iconUrl
  );
}

function CategoryForm({
  editing,
  draft,
  saving,
  localFeedback,
  onChange,
  onSubmit,
  onCancel,
  onBack,
}: {
  editing: Category | null;
  draft: CategoryDraft;
  saving: boolean;
  localFeedback: AdminFeedback | null;
  onChange: (patch: Partial<CategoryDraft>) => void;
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
          <span className="eyebrow">{editing ? "编辑收藏夹" : "新建收藏夹"}</span>
          <h2>{editing ? editing.name : "添加一个收藏夹"}</h2>
        </div>
      </div>
      <label>
        名称
        <input
          value={draft.name}
          onChange={(event) => onChange({ name: event.target.value })}
          placeholder="例如：设计资源"
        />
      </label>
      <label>
        描述
        <input
          value={draft.description}
          onChange={(event) => onChange({ description: event.target.value })}
          placeholder="一句话说明这个收藏夹"
        />
      </label>
      <IconFields
        icon={draft.icon}
        iconKind={draft.iconKind}
        iconUrl={draft.iconUrl}
        onChange={onChange}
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
              <Check size={16} aria-hidden="true" /> 保存收藏夹
            </span>
            <span data-hidden={!saving ? "true" : undefined} aria-hidden={!saving}>保存中…</span>
          </span>
        </button>
      </div>
    </section>
  );
}

export function CategoriesTab({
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
  const [draft, setDraft] = useState<CategoryDraft>(emptyCategoryDraft);
  const [mobileView, setMobileView] = useState<"list" | "editor">("list");
  const [localFeedback, setLocalFeedback] = useState<AdminFeedback | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const editing = useMemo(
    () => (editingId !== null ? data.categories.find((c) => c.id === editingId) ?? null : null),
    [data.categories, editingId],
  );

  const baseline = useMemo(() => categoryToDraft(editing), [editing]);
  const dirty = !isSameDraft(draft, baseline);

  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  const reset = () => {
    setEditingId(null);
    setDraft(emptyCategoryDraft);
    setLocalFeedback(null);
    setMobileView("list");
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["bootstrap"] });

  const mutation = useSaveMutation(
    createCategory,
    updateCategory,
    () => {
      const fb: AdminFeedback = { kind: "success", message: "分类已保存" };
      onFeedback(fb);
      setLocalFeedback(fb);
      setEditingId(null);
      setDraft(emptyCategoryDraft);
      setMobileView("list");
      void refresh();
    },
    (error) => {
      const fb: AdminFeedback = { kind: "error", message: error.message || "分类保存失败" };
      onFeedback(fb);
      setLocalFeedback(fb);
    },
  );

  const deleteMut = useMutation({
    mutationFn: deleteCategory,
    onSuccess: (_result, deletedId) => {
      onFeedback({ kind: "success", message: "分类已删除" });
      if (editingId === deletedId) {
        setEditingId(null);
        setDraft(emptyCategoryDraft);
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
      setDraft(emptyCategoryDraft);
      setLocalFeedback(null);
      setMobileView("editor");
    });

  const startEdit = (category: Category) =>
    runGuarded(() => {
      setEditingId(category.id);
      setDraft(categoryToDraft(category));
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
                <span className="eyebrow">目录结构</span>
                <h2>收藏夹（{data.categories.length}）</h2>
              </div>
              <button type="button" className="primary-button" onClick={startCreate}>
                <Plus size={16} aria-hidden="true" /> 新增收藏夹
              </button>
            </div>
            {data.categories.length > 0 ? (
              <div className="admin-list">
                {data.categories.map((category) => (
                  <div
                    className={`admin-list-row ${editingId === category.id ? "is-selected" : ""}`}
                    key={category.id}
                  >
                    <span className="admin-item-icon">
                      <ItemIcon
                        icon={category.icon}
                        iconKind={category.iconKind}
                        iconUrl={category.iconUrl}
                        size={18}
                      />
                    </span>
                    <span className="admin-item-copy">
                      <strong>{category.name}</strong>
                      <small>
                        {category.description ? `${category.description} · ` : ""}
                        {category.links.length} 个链接
                      </small>
                    </span>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="icon-button subtle"
                        onClick={() => startEdit(category)}
                        title={`编辑 ${category.name}`}
                        aria-label={`编辑 ${category.name}`}
                      >
                        <Edit3 size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-button subtle danger"
                        onClick={() => {
                          setDeleteError("");
                          setDeleteTarget(category);
                        }}
                        title={`删除 ${category.name}`}
                        aria-label={`删除 ${category.name}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="panel-empty">还没有收藏夹，点击右上角新增第一个分类。</p>
            )}
          </section>
          <CategoryForm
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
        title={deleteTarget ? `删除「${deleteTarget.name}」收藏夹？` : "删除收藏夹？"}
        description={
          deleteTarget && deleteTarget.links.length > 0
            ? `此收藏夹下共有 ${deleteTarget.links.length} 个链接，删除分类将同时删除这些关联链接且不可撤销。`
            : "删除后将从主页目录和侧栏大纲移除，此操作不可撤销。"
        }
        confirmLabel="删除收藏夹"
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
        description="继续操作将清空当前收藏夹表单中尚未保存的内容。"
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

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, CircleAlert, Edit3, Plus, Trash2 } from "lucide-react";
import { createLink, deleteLink, updateLink } from "../../api";
import { ItemIcon } from "../../components/icons/ItemIcon";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { TactileSwitch } from "../../components/ui/TactileSwitch";
import { FormControlsDisabled, ThemedSelect } from "../../components/ui/ThemedSelect";
import { useSaveMutation } from "../../hooks/use-save-mutation";
import type { BootstrapData, Category, LinkItem } from "../../data";
import { IconFields } from "./IconFields";
import {
  emptyLinkDraft,
  type AdminFeedback,
  type LinkDraft,
} from "./types";

function linkToDraft(item: LinkItem | null, defaultCategoryId: number): LinkDraft {
  if (!item) return { ...emptyLinkDraft, categoryId: defaultCategoryId };
  return {
    name: item.name,
    description: item.description,
    url: item.url,
    icon: item.icon,
    iconKind: item.iconKind ?? "builtin",
    iconUrl: item.iconUrl ?? "",
    connectivityEnabled: item.connectivityEnabled !== false,
    categoryId: item.categoryId,
  };
}

function isSameDraft(a: LinkDraft, b: LinkDraft) {
  return (
    a.name === b.name &&
    a.description === b.description &&
    a.url === b.url &&
    a.icon === b.icon &&
    a.iconKind === b.iconKind &&
    a.iconUrl === b.iconUrl &&
    a.connectivityEnabled === b.connectivityEnabled &&
    a.categoryId === b.categoryId
  );
}

function LinkForm({
  editing,
  draft,
  validCategoryId,
  categories,
  saving,
  localFeedback,
  onChange,
  onSubmit,
  onCancel,
  onBack,
}: {
  editing: LinkItem | null;
  draft: LinkDraft;
  validCategoryId: number;
  categories: Category[];
  saving: boolean;
  localFeedback: AdminFeedback | null;
  onChange: (patch: Partial<LinkDraft>) => void;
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
          <span className="eyebrow">{editing ? "编辑链接" : "新建链接"}</span>
          <h2>{editing ? editing.name : "添加一个链接"}</h2>
        </div>
      </div>

      <div className="editor-group">
        <p className="editor-group-title">链接内容</p>
        <label>
          名称
          <input
            value={draft.name}
            onChange={(event) => onChange({ name: event.target.value })}
            placeholder="例如：Notion"
          />
        </label>
        <label>
          描述
          <input
            value={draft.description}
            onChange={(event) => onChange({ description: event.target.value })}
            placeholder="简短的用途描述"
          />
        </label>
        <label>
          地址
          <input
            value={draft.url}
            onChange={(event) => onChange({ url: event.target.value })}
            placeholder="https://"
            inputMode="url"
          />
        </label>
      </div>

      <div className="editor-group">
        <p className="editor-group-title">分类归属与图标</p>
        <label>
          所属分类
          <ThemedSelect
            aria-label="所属分类"
            value={categories.length ? String(validCategoryId) : ""}
            disabled={!categories.length}
            placeholder="请先创建收藏夹"
            onValueChange={(value) => onChange({ categoryId: Number(value) })}
            options={categories.map((category) => ({
              value: String(category.id),
              label: category.name,
            }))}
          />
        </label>
        {categories.length === 0 && (
          <p className="form-empty" role="status">
            尚无收藏夹，请先前往「分类」分区创建收藏夹后再添加链接。
          </p>
        )}
        <IconFields
          icon={draft.icon}
          iconKind={draft.iconKind}
          iconUrl={draft.iconUrl}
          websiteUrl={draft.url}
          onChange={onChange}
        />
      </div>

      <TactileSwitch
        label="在主页显示本机连通性"
        description="开启后由访问者浏览器定时检测此链接访问耗时"
        checked={draft.connectivityEnabled}
        onCheckedChange={(checked) => onChange({ connectivityEnabled: checked })}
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
          disabled={
            saving ||
            !draft.name.trim() ||
            !draft.url.trim() ||
            !categories.some((category) => category.id === validCategoryId)
          }
        >
          <span className="btn-async-slot">
            <span data-hidden={saving ? "true" : undefined} aria-hidden={saving}>
              <Check size={16} aria-hidden="true" /> 保存链接
            </span>
            <span data-hidden={!saving ? "true" : undefined} aria-hidden={!saving}>保存中…</span>
          </span>
        </button>
      </div>
    </section>
  );
}

export function LinksTab({
  data,
  onFeedback,
  onDirtyChange,
}: {
  data: BootstrapData;
  onFeedback: (feedback: AdminFeedback) => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const defaultCategoryId = data.categories[0]?.id ?? 0;
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<LinkDraft>(() => ({
    ...emptyLinkDraft,
    categoryId: defaultCategoryId,
  }));
  const [mobileView, setMobileView] = useState<"list" | "editor">("list");
  const [localFeedback, setLocalFeedback] = useState<AdminFeedback | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LinkItem | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const allEntries = useMemo(
    () => data.categories.flatMap((category) => category.links.map((item) => ({ item, category }))),
    [data.categories],
  );

  const editing = useMemo(
    () => (editingId !== null ? allEntries.find((entry) => entry.item.id === editingId)?.item ?? null : null),
    [allEntries, editingId],
  );

  const validLinkCategory = data.categories.some((category) => category.id === draft.categoryId)
    ? draft.categoryId
    : defaultCategoryId;

  const baseline = useMemo(
    () => linkToDraft(editing, defaultCategoryId),
    [editing, defaultCategoryId],
  );
  const dirty = !isSameDraft({ ...draft, categoryId: validLinkCategory }, baseline);

  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  const reset = () => {
    setEditingId(null);
    setDraft({ ...emptyLinkDraft, categoryId: defaultCategoryId });
    setLocalFeedback(null);
    setMobileView("list");
  };

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["bootstrap"] });

  const mutation = useSaveMutation(
    createLink,
    updateLink,
    () => {
      const fb: AdminFeedback = { kind: "success", message: "链接已保存" };
      onFeedback(fb);
      setLocalFeedback(fb);
      setEditingId(null);
      setDraft({ ...emptyLinkDraft, categoryId: defaultCategoryId });
      setMobileView("list");
      void refresh();
    },
    (error) => {
      const fb: AdminFeedback = { kind: "error", message: error.message || "链接保存失败" };
      onFeedback(fb);
      setLocalFeedback(fb);
    },
  );

  const save = () => {
    if (!validLinkCategory) return;
    mutation.save(editing?.id, {
      name: draft.name,
      description: draft.description,
      url: draft.url,
      icon: draft.icon,
      iconKind: draft.iconKind,
      iconUrl: draft.iconUrl,
      categoryId: validLinkCategory,
      featured: editing?.featured ?? false,
      visible: editing?.visible ?? true,
      connectivityEnabled: draft.connectivityEnabled,
    });
  };

  const deleteMut = useMutation({
    mutationFn: deleteLink,
    onSuccess: (_result, deletedId) => {
      onFeedback({ kind: "success", message: "链接已删除" });
      if (editingId === deletedId) {
        setEditingId(null);
        setDraft({ ...emptyLinkDraft, categoryId: defaultCategoryId });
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
      setDraft({ ...emptyLinkDraft, categoryId: defaultCategoryId });
      setLocalFeedback(null);
      setMobileView("editor");
    });

  const startEdit = (item: LinkItem) =>
    runGuarded(() => {
      setEditingId(item.id);
      setDraft(linkToDraft(item, defaultCategoryId));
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
                <span className="eyebrow">链接目录</span>
                <h2>全部链接（{allEntries.length}）</h2>
              </div>
              <button type="button" className="primary-button" onClick={startCreate}>
                <Plus size={16} aria-hidden="true" /> 新增链接
              </button>
            </div>
            {allEntries.length > 0 ? (
              <div className="admin-list">
                {allEntries.map(({ item, category }) => (
                  <div
                    className={`admin-list-row ${editingId === item.id ? "is-selected" : ""}`}
                    key={item.id}
                  >
                    <span className="admin-item-icon">
                      <ItemIcon
                        icon={item.icon}
                        iconKind={item.iconKind}
                        iconUrl={item.iconUrl}
                        websiteUrl={item.url}
                        size={18}
                      />
                    </span>
                    <span className="admin-item-copy">
                      <strong>{item.name}</strong>
                      <small>
                        {category.name} · {item.url}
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
                ))}
              </div>
            ) : (
              <p className="panel-empty">还没有链接，点击右上角添加常用网站。</p>
            )}
          </section>
          <LinkForm
            editing={editing}
            draft={draft}
            validCategoryId={validLinkCategory}
            categories={data.categories}
            saving={mutation.isPending}
            localFeedback={localFeedback}
            onChange={(patch) => {
              setLocalFeedback(null);
              setDraft((prev) => ({ ...prev, ...patch }));
            }}
            onSubmit={save}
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
        title={deleteTarget ? `删除「${deleteTarget.name}」链接？` : "删除链接？"}
        description="删除后该链接将从主页收藏目录中永久移除，此操作不可撤销。"
        confirmLabel="删除链接"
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
        description="继续操作将清空当前链接表单中尚未保存的内容。"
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

import { useRef } from "react";
import { Dialog } from "radix-ui";
import { AlertTriangle, X } from "lucide-react";

type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  pending?: boolean;
  error?: string;
  onConfirm: () => void;
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "取消",
  tone = "danger",
  pending = false,
  error,
  onConfirm,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="confirm-overlay" />
        <Dialog.Content
          className="confirm-dialog"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            cancelRef.current?.focus();
          }}
          onEscapeKeyDown={(event) => {
            if (pending) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (pending) event.preventDefault();
          }}
        >
          <div className="confirm-dialog-header">
            <span className={`confirm-dialog-icon ${tone}`} aria-hidden="true">
              <AlertTriangle size={18} />
            </span>
            <div className="confirm-dialog-title-wrap">
              <Dialog.Title className="confirm-dialog-title">{title}</Dialog.Title>
              <Dialog.Description className="confirm-dialog-desc">
                {description}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="icon-button subtle confirm-dialog-close"
                disabled={pending}
                aria-label="关闭确认框"
              >
                <X size={18} />
              </button>
            </Dialog.Close>
          </div>

          {error && (
            <p className="confirm-dialog-error" role="alert">
              {error}
            </p>
          )}

          <div className="confirm-dialog-actions">
            <button
              ref={cancelRef}
              type="button"
              className="quiet-button"
              disabled={pending}
              onClick={() => onOpenChange(false)}
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              className={tone === "danger" ? "danger-button" : "primary-button"}
              disabled={pending}
              onClick={onConfirm}
            >
              {pending ? "处理中…" : confirmLabel}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

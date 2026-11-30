import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export function ConfirmationDialog({
  title,
  children,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => string | null;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  function confirm() {
    if (!dialogRef.current?.open) return;
    const saveError = onConfirm();
    if (saveError) setError(saveError);
    else dialogRef.current?.close();
  }

  return (
    <dialog
      ref={dialogRef}
      className="confirmation-dialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={onClose}
    >
      <h2 id={titleId}>{title}</h2>
      <p id={descriptionId}>{children}</p>
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
      <div className="button-row">
        <button
          className="button button-secondary"
          type="button"
          onClick={() => dialogRef.current?.close()}
        >
          キャンセル
        </button>
        <button className="button button-danger" type="button" onClick={confirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}

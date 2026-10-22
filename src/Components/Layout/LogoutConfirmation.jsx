import { useEffect, useRef } from "react";
import { LogOut } from "lucide-react";
import "./LogoutConfirmation.css";

function LogoutConfirmation({ onCancel, onConfirm }) {
  const dialogRef = useRef(null);
  const cancelButtonRef = useRef(null);

  useEffect(() => {
    cancelButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = dialogRef.current?.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  return (
    <div
      className="logout-confirm-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        className="logout-confirm-dialog"
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="logout-confirm-title"
        aria-describedby="logout-confirm-description"
      >
        <span className="logout-confirm-icon">
          <LogOut size={19} aria-hidden="true" />
        </span>
        <h2 id="logout-confirm-title">Log out of FinTrack?</h2>
        <p id="logout-confirm-description">
          You’ll need to sign in again to access your account.
        </p>
        <div className="logout-confirm-actions">
          <button
            ref={cancelButtonRef}
            className="logout-cancel-button"
            type="button"
            onClick={onCancel}
          >
            Stay signed in
          </button>
          <button
            className="logout-confirm-button"
            type="button"
            onClick={onConfirm}
          >
            Log out
          </button>
        </div>
      </section>
    </div>
  );
}

export default LogoutConfirmation;

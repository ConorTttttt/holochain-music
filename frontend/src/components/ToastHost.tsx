import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import type { ToastItem } from '../types/api';

interface ToastHostProps {
  toast: ToastItem | null;
  onDismiss: () => void;
}

export function ToastHost({ toast, onDismiss }: ToastHostProps) {
  if (!toast) return null;

  return (
    <div className="hm-toast-stack" role="status" aria-live="polite">
      <div key={toast.id} className={`hm-toast is-${toast.tone}`}>
        {toast.tone === 'success' ? (
          <CheckCircle2 size={16} aria-hidden="true" />
        ) : toast.tone === 'error' ? (
          <AlertCircle size={16} aria-hidden="true" />
        ) : (
          <Info size={16} aria-hidden="true" />
        )}
        <span className="hm-toast-message">{toast.message}</span>
        <button
          type="button"
          className="hm-icon-btn is-xs"
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

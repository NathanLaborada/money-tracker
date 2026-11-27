import { useEffect } from 'react';
import type { NoticeKind } from '../types';

export interface Notice {
  id: number;
  kind: NoticeKind;
  text: string;
}

export default function Toast({ notice, onDismiss }: { notice: Notice | null; onDismiss: () => void }) {
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(onDismiss, notice.kind === 'error' ? 8000 : 3000);
    return () => clearTimeout(timer);
  }, [notice, onDismiss]);

  return (
    <div className="toast-region" role="status" aria-live="polite">
      {notice && (
        <div className={`toast toast-${notice.kind}`}>
          <span>{notice.text}</span>
          <button type="button" className="toast-close" onClick={onDismiss} aria-label="Dismiss message">
            ×
          </button>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import Modal from '../../dashboard/ui/Modal';
import Spinner from '../../ui/Spinner';

/**
 * Generic confirm dialog. `onConfirm(reason?)` may be async; return false to keep it open.
 * Set `withReason` to collect an optional note (e.g. suspension reason).
 */
export default function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', tone = 'brand', withReason = false, reasonLabel = 'Reason (optional)', onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) {
      setBusy(false);
      setReason('');
    }
  }, [open]);

  const confirm = async () => {
    setBusy(true);
    const ok = await onConfirm(reason.trim() || undefined);
    if (ok === false) setBusy(false);
  };

  const btn = tone === 'danger' ? 'btn bg-red-600 text-white hover:bg-red-700' : tone === 'electric' ? 'btn-electric' : 'btn-primary';

  return (
    <Modal
      open={open}
      onClose={onClose}
      locked={busy}
      size="sm"
      title={title}
      icon={AlertTriangle}
      tone={tone === 'danger' ? 'danger' : tone === 'electric' ? 'electric' : 'brand'}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={busy} className="btn-outline">Cancel</button>
          <button type="button" onClick={confirm} disabled={busy} className={btn}>
            {busy && <Spinner className="h-4 w-4" />} {confirmLabel}
          </button>
        </>
      }
    >
      <div className="text-sm text-slate-600">{message}</div>
      {withReason && (
        <div className="mt-4">
          <label htmlFor="confirm-reason" className="label">{reasonLabel}</label>
          <input id="confirm-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className="input" />
        </div>
      )}
    </Modal>
  );
}

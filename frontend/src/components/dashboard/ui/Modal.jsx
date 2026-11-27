import { useEffect } from 'react';
import { X } from 'lucide-react';

/** Accessible modal: Escape to close, scroll lock, click-outside to close. */
export default function Modal({ open, onClose, title, icon: Icon, tone = 'brand', children, footer, size = 'md', locked = false }) {
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && !locked && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, locked, onClose]);

  if (!open) return null;
  const toneClass = { brand: 'bg-brand-50 text-brand-600', danger: 'bg-red-50 text-red-600', electric: 'bg-electric-50 text-electric-600' }[tone];
  const width = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-6xl' }[size];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => !locked && onClose()} />
      <div className={`relative w-full ${width} animate-scale-in overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl`}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            {Icon && (
              <span className={`grid h-9 w-9 place-items-center rounded-lg ${toneClass}`}>
                <Icon className="h-5 w-5" />
              </span>
            )}
            <h2 className="text-lg font-bold">{title}</h2>
          </div>
          <button type="button" onClick={onClose} disabled={locked} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy-900 disabled:opacity-40" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className={`${size === 'xl' ? 'max-h-[78vh]' : 'max-h-[70vh]'} overflow-y-auto px-6 py-5`}>{children}</div>
        {footer && <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

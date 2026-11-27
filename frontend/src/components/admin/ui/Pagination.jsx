import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ meta, onPage }) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3 text-sm text-slate-600">
      <span>
        Page <strong>{meta.page}</strong> of {meta.totalPages} · {meta.total} total
      </span>
      <div className="flex gap-2">
        <button type="button" onClick={() => onPage(meta.page - 1)} disabled={meta.page <= 1} className="btn-outline px-3 py-1.5" aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button type="button" onClick={() => onPage(meta.page + 1)} disabled={meta.page >= meta.totalPages} className="btn-outline px-3 py-1.5" aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

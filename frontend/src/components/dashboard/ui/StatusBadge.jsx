import { Loader2 } from 'lucide-react';

const MAP = {
  // subscriptions
  active: { label: 'Active', cls: 'bg-brand-100 text-brand-700', dot: 'bg-brand-500' },
  pending: { label: 'Pending', cls: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500' },
  suspended: { label: 'Suspended', cls: 'bg-red-100 text-red-600', dot: 'bg-red-500' },
  // staging
  ready: { label: 'Ready', cls: 'bg-brand-100 text-brand-700', dot: 'bg-brand-500' },
  provisioning: { label: 'Provisioning…', cls: 'bg-electric-50 text-electric-700', spin: true },
  cloning: { label: 'Cloning…', cls: 'bg-electric-50 text-electric-700', spin: true },
  deploying: { label: 'Deploying…', cls: 'bg-violet-100 text-violet-700', spin: true },
  deleting: { label: 'Destroying…', cls: 'bg-red-100 text-red-600', spin: true },
  failed: { label: 'Failed', cls: 'bg-red-100 text-red-600', dot: 'bg-red-500' },
  // deployment logs
  success: { label: 'SUCCESS', cls: 'bg-brand-100 text-brand-700', dot: 'bg-brand-500' },
  in_progress: { label: 'IN_PROGRESS', cls: 'bg-electric-50 text-electric-700', spin: true },
};

export default function StatusBadge({ status, label = undefined, className = '' }) {
  const s = MAP[status] || { label: status, cls: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' };
  return (
    <span className={`badge whitespace-nowrap ${s.cls} ${className}`}>
      {s.spin ? <Loader2 className="h-3 w-3 animate-spin" /> : <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />}
      {label || s.label}
    </span>
  );
}

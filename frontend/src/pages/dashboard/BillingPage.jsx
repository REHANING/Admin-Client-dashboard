import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Receipt, Wallet, CalendarClock, Server, Globe, FileText, Printer, Plus } from 'lucide-react';
import PageHeader from '../../components/dashboard/ui/PageHeader';
import KpiCard from '../../components/dashboard/ui/KpiCard';
import StatusBadge from '../../components/dashboard/ui/StatusBadge';
import EmptyState from '../../components/dashboard/ui/EmptyState';
import Modal from '../../components/dashboard/ui/Modal';
import Spinner from '../../components/ui/Spinner';
import { useDashboard } from '../../context/DashboardContext';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { daysUntil, formatDate, formatPKR } from '../../utils/format';

const orderNo = (id) => `PK-${String(id).slice(-8).toUpperCase()}`;
const describe = (s) =>
  s.type === 'hosting'
    ? `${s.planSnapshot?.name || 'Hosting'} (${s.billingCycle === 'monthly' ? '1 month' : '1 year'})`
    : s.planSnapshot?.name || 'Domain registration';

function InvoiceModal({ order, onClose }) {
  const { user } = useAuth();
  const { config } = useSite();
  if (!order) return null;
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={`Invoice ${orderNo(order._id)}`}
      icon={FileText}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-outline">Close</button>
          <button type="button" onClick={() => window.print()} className="btn-dark"><Printer className="h-4 w-4" /> Print / Save PDF</button>
        </>
      }
    >
      <div id="invoice-print" className="text-sm text-slate-700">
        <div className="flex flex-wrap justify-between gap-4">
          <div>
            <p className="font-display text-xl font-extrabold text-navy-900">{config.siteName || 'PKHosting'}</p>
            <p className="text-xs text-slate-500">{config.officeAddress}</p>
            <p className="text-xs text-slate-500">{config.supportEmail}</p>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-wider text-slate-500">Invoice</p>
            <p className="font-mono font-semibold text-navy-900">{orderNo(order._id)}</p>
            <p className="text-xs text-slate-500">Issued {formatDate(order.startedAt || order.createdAt)}</p>
            <span className="mt-1 inline-block rounded-full bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-700">PAID</span>
          </div>
        </div>
        <div className="mt-6 rounded-xl bg-slate-50 p-4">
          <p className="text-xs uppercase tracking-wider text-slate-500">Billed to</p>
          <p className="font-semibold text-navy-900">{user?.name}</p>
          <p className="text-xs text-slate-500">{user?.email}{user?.phone ? ` · ${user.phone}` : ''}</p>
        </div>
        <table className="mt-6 w-full">
          <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="py-2">Description</th><th className="py-2">Period</th><th className="py-2 text-right">Amount</th></tr>
          </thead>
          <tbody>
            <tr className="border-b border-slate-100">
              <td className="py-3"><p className="font-semibold text-navy-900">{describe(order)}</p><p className="text-xs text-slate-500">{order.domainName}</p></td>
              <td className="py-3 text-xs">{formatDate(order.startedAt)} – {formatDate(order.expiresAt)}</td>
              <td className="py-3 text-right font-semibold text-navy-900">{formatPKR(order.pricePaidPKR)}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr><td colSpan={2} className="pt-4 text-right font-semibold text-navy-900">Total paid</td><td className="pt-4 text-right font-display text-lg font-extrabold text-navy-900">{formatPKR(order.pricePaidPKR)}</td></tr>
          </tfoot>
        </table>
        <p className="mt-6 text-xs text-slate-400">All prices in Pakistani Rupees (PKR), inclusive of applicable taxes. Thank you for your business!</p>
      </div>
    </Modal>
  );
}

export default function BillingPage() {
  const { subscriptions, loading } = useDashboard();
  const [invoice, setInvoice] = useState(null);

  const orders = useMemo(
    () => [...subscriptions].sort((a, b) => new Date(b.startedAt || b.createdAt) - new Date(a.startedAt || a.createdAt)),
    [subscriptions]
  );
  const totalSpent = orders.reduce((sum, o) => sum + (o.pricePaidPKR || 0), 0);
  const upcoming = orders
    .filter((o) => o.status === 'active' && (daysUntil(o.expiresAt) ?? 999) <= 90)
    .sort((a, b) => new Date(a.expiresAt) - new Date(b.expiresAt));
  const next = [...orders].filter((o) => o.status === 'active').sort((a, b) => new Date(a.expiresAt) - new Date(b.expiresAt))[0];

  return (
    <div className="space-y-8">
      <PageHeader title="Billing & Orders" subtitle="Your order history, invoices and upcoming renewals." actions={<Link to="/#pricing" className="btn-primary"><Plus className="h-4 w-4" /> New Order</Link>} />

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard icon={Wallet} label="Total spent" value={formatPKR(totalSpent)} loading={loading} />
        <KpiCard icon={Receipt} label="Orders" value={orders.length} tone="electric" loading={loading} />
        <KpiCard icon={CalendarClock} label="Next renewal" value={next ? formatDate(next.expiresAt, { day: 'numeric', month: 'short' }) : '—'} hint={next?.domainName} tone="amber" loading={loading} />
      </div>

      {upcoming.length > 0 && (
        <section className="card p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold"><CalendarClock className="h-5 w-5 text-amber-500" /> Renewals in the next 90 days</h2>
          <ul className="mt-4 divide-y divide-slate-100">
            {upcoming.map((o) => (
              <li key={o._id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span className="font-semibold text-navy-900">{o.domainName} <span className="font-normal text-slate-500">· {describe(o)}</span></span>
                <span className="text-slate-600">
                  {formatDate(o.expiresAt)} · {formatPKR(o.pricePaidPKR)} · {o.autoRenew ? <span className="text-brand-600">auto-renews</span> : <span className="text-amber-600">manual renewal</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4"><h2 className="text-lg font-bold">Order History</h2></div>
        {loading ? (
          <div className="p-8 text-center text-brand-500"><Spinner /></div>
        ) : orders.length === 0 ? (
          <div className="p-6"><EmptyState icon={Receipt} title="No orders yet" action={<Link to="/#pricing" className="btn-primary">Browse plans</Link>} /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Order</th>
                  <th className="px-6 py-3">Service</th>
                  <th className="px-6 py-3">Date</th>
                  <th className="px-6 py-3">Renews</th>
                  <th className="px-6 py-3 text-right">Amount</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o._id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-4 font-mono text-xs font-semibold text-navy-900">{orderNo(o._id)}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {o.type === 'hosting' ? <Server className="h-4 w-4 text-slate-400" /> : <Globe className="h-4 w-4 text-slate-400" />}
                        <div>
                          <p className="font-semibold text-navy-900">{describe(o)}</p>
                          <p className="text-xs text-slate-500">{o.domainName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-600">{formatDate(o.startedAt || o.createdAt)}</td>
                    <td className="px-6 py-4 text-slate-600">{formatDate(o.expiresAt)}</td>
                    <td className="px-6 py-4 text-right font-semibold text-navy-900">{formatPKR(o.pricePaidPKR)}</td>
                    <td className="px-6 py-4"><StatusBadge status={o.status} /></td>
                    <td className="px-6 py-4 text-right">
                      <button type="button" onClick={() => setInvoice(o)} className="btn-outline px-3 py-1.5 text-xs"><FileText className="h-3.5 w-3.5" /> Invoice</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <InvoiceModal order={invoice} onClose={() => setInvoice(null)} />
    </div>
  );
}

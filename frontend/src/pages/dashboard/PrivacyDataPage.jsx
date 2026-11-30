import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Download, Mail, Cookie, Trash2, FileText, AlertTriangle, CheckCircle2 } from 'lucide-react';
import PageHeader from '../../components/dashboard/ui/PageHeader';
import Toggle from '../../components/dashboard/ui/Toggle';
import Modal from '../../components/dashboard/ui/Modal';
import Spinner from '../../components/ui/Spinner';
import { authApi } from '../../api/services';
import { getErrorMessage } from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useConsent } from '../../context/ConsentContext';
import { useToast } from '../../context/ToastContext';
import { useDashboard } from '../../context/DashboardContext';
import { formatDateTime } from '../../utils/format';

/** Self-service data-subject rights: access/portability, marketing opt-out, cookie consent, erasure. */
export default function PrivacyDataPage() {
  const { user, logout } = useAuth();
  const { consentRecord, categories, openPreferences } = useConsent();
  const { subscriptions } = useDashboard();
  const toast = useToast();
  const navigate = useNavigate();
  const [marketing, setMarketing] = useState(Boolean(user?.privacy?.marketingOptIn));
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const activeServices = subscriptions.filter((s) => ['active', 'pending'].includes(s.status));

  const download = async () => {
    setExporting(true);
    try {
      const { blob, filename } = await authApi.exportMyData();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Your data export has been downloaded');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const toggleMarketing = async (v) => {
    setSaving(true);
    try {
      const res = await authApi.updatePrivacy(v);
      setMarketing(Boolean(res.privacy?.marketingOptIn));
      toast.success(v ? 'Subscribed to offers & news' : 'Unsubscribed from marketing emails');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await authApi.deleteAccount(password);
      logout();
      navigate('/');
      toast.success(`${res.message} Reference: ${res.data.reference}`, { duration: 10000 });
    } catch (err) {
      setDeleteError(getErrorMessage(err));
      setDeleting(false);
    }
  };

  const Card = ({ icon: Icon, title, children, tone = 'brand' }) => (
    <section className="card p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Icon className={`h-5 w-5 ${tone === 'danger' ? 'text-red-500' : 'text-brand-600'}`} /> {title}
      </h2>
      <div className="mt-3 text-sm text-slate-600">{children}</div>
    </section>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Privacy & Data"
        subtitle="See and control the personal data we hold about you. Your rights under GDPR and Pakistani law (PECA 2016)."
        actions={<Link to="/privacy-policy" className="btn-outline"><FileText className="h-4 w-4" /> Privacy Policy</Link>}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card icon={Download} title="Download my data">
          <p>Get a copy of everything linked to your account (profile, services, staging history and consent records) as a machine-readable JSON file.</p>
          <button type="button" onClick={download} disabled={exporting} className="btn-primary mt-4">
            {exporting ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />} Download my data (JSON)
          </button>
        </Card>

        <Card icon={Mail} title="Marketing emails">
          <div className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 p-4">
            <div>
              <p className="font-semibold text-navy-900">Offers & hosting tips</p>
              <p className="text-xs text-slate-500">Service emails (invoices, security alerts) are always sent.</p>
            </div>
            <Toggle checked={marketing} onChange={toggleMarketing} loading={saving} label="Marketing emails" />
          </div>
          {user?.privacy?.termsAcceptedAt && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-brand-500" /> Terms & Privacy Policy accepted {formatDateTime(user.privacy.termsAcceptedAt)} (version {user.privacy.policyVersion})
            </p>
          )}
        </Card>

        <Card icon={Cookie} title="Cookie consent">
          <p>
            {consentRecord
              ? <>Saved {formatDateTime(consentRecord.timestamp)}: {Object.entries(categories).filter(([k]) => k !== 'necessary').map(([k, v]) => `${k} ${v ? 'on' : 'off'}`).join(' · ')}.</>
              : 'You haven’t made a cookie choice on this device yet.'}
          </p>
          <button type="button" onClick={openPreferences} className="btn-outline mt-4"><Cookie className="h-4 w-4" /> Change cookie settings</button>
        </Card>

        <Card icon={ShieldCheck} title="How we protect your data">
          <ul className="list-disc space-y-1 pl-5">
            <li>Passwords are hashed; card details are never stored.</li>
            <li>Server logs contain no IP addresses; consent records store only a one-way IP hash.</li>
            <li>Staging copies of your site are sanitised automatically.</li>
            <li>Fonts are self-hosted, and no trackers load without your consent.</li>
          </ul>
        </Card>
      </div>

      <section className="card border-red-200 p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-red-700"><Trash2 className="h-5 w-5" /> Delete my account</h2>
        <p className="mt-2 text-sm text-slate-600">
          Permanently erase your personal data (name, email, phone) and staging environments. Billing records are kept in anonymised form as required by tax law.
        </p>
        {activeServices.length > 0 ? (
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            You have {activeServices.length} active service(s) ({activeServices.map((s) => s.domainName).join(', ')}). To protect your websites, they must expire or be cancelled by support before the account can be deleted.
          </p>
        ) : (
          <button type="button" onClick={() => { setDeleteOpen(true); setPassword(''); setTyped(''); setDeleteError(''); }} className="btn mt-4 bg-red-600 text-white hover:bg-red-700">
            <Trash2 className="h-4 w-4" /> Delete my account
          </button>
        )}
      </section>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        locked={deleting}
        size="sm"
        title="Delete your account?"
        icon={Trash2}
        tone="danger"
        footer={
          <>
            <button type="button" onClick={() => setDeleteOpen(false)} disabled={deleting} className="btn-outline">Cancel</button>
            <button type="button" onClick={deleteAccount} disabled={deleting || typed !== 'DELETE' || !password} className="btn bg-red-600 text-white hover:bg-red-700">
              {deleting && <Spinner className="h-4 w-4" />} Delete permanently
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">This cannot be undone. You will be logged out everywhere.</p>
        {deleteError && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{deleteError}</p>}
        <label htmlFor="del-password" className="label mt-4">Your password</label>
        <input id="del-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input" autoComplete="current-password" />
        <label htmlFor="del-confirm" className="label mt-4">Type <span className="font-mono text-red-600">DELETE</span> to confirm</label>
        <input id="del-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} className="input font-mono" autoComplete="off" />
      </Modal>
    </div>
  );
}

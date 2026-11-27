import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Mail, Lock, LogIn, User, ShieldCheck, AlertCircle, ShoppingCart } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import FormField from '../components/auth/FormField';
import Spinner from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage, getFieldErrors } from '../api/axiosClient';

const DEMO_ACCOUNTS = {
  client: { email: 'user@pkhosting.com', password: 'User@123' },
  admin: { email: 'admin@pkhosting.com', password: 'Admin@123' },
};

export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const pendingCheckout = Boolean(sessionStorage.getItem('pk_pending_checkout'));

  const onChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setErrors((er) => ({ ...er, [e.target.name]: undefined }));
  };

  const fillDemo = (kind) => {
    setForm(DEMO_ACCOUNTS[kind]);
    setErrors({});
    setFormError('');
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email)) nextErrors.email = 'Please enter a valid email';
    if (!form.password) nextErrors.password = 'Password is required';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    setFormError('');
    try {
      await login(form.email.trim(), form.password);
      // GuestOnlyRoute redirects (role dashboard / previous page / resumed checkout).
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to manage your hosting, domains and staging sites.">
      {(pendingCheckout || location.state?.from) && (
        <div className="mb-6 flex items-center gap-2 rounded-xl border border-electric-600/20 bg-electric-50 px-4 py-3 text-sm text-electric-700">
          <ShoppingCart className="h-4 w-4 shrink-0" />
          {pendingCheckout ? 'Log in to complete your order. Your cart is saved.' : 'Please log in to continue.'}
        </div>
      )}

      {/* Demo helpers */}
      <div className="mb-6 rounded-2xl border border-dashed border-slate-300 bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Quick demo login</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => fillDemo('client')} className="btn-outline px-3 py-2 text-xs">
            <User className="h-4 w-4 text-brand-600" /> Fill Demo Client
          </button>
          <button type="button" onClick={() => fillDemo('admin')} className="btn-outline px-3 py-2 text-xs">
            <ShieldCheck className="h-4 w-4 text-electric-600" /> Fill Demo Admin
          </button>
        </div>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {formError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {formError}
          </div>
        )}
        <FormField label="Email address" name="email" type="email" icon={Mail} value={form.email} onChange={onChange} error={errors.email} autoComplete="email" placeholder="you@example.com" />
        <FormField label="Password" name="password" type="password" icon={Lock} value={form.password} onChange={onChange} error={errors.password} autoComplete="current-password" placeholder="••••••••" />
        <button type="submit" className="btn-primary w-full py-3" disabled={submitting}>
          {submitting ? <Spinner className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}
          {submitting ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <p className="mt-8 text-center text-sm text-slate-600">
        New to PKHosting?{' '}
        <Link to="/register" state={location.state} className="font-semibold text-brand-600 hover:text-brand-700">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}

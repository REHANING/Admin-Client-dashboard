import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Mail, Lock, User, Phone, UserPlus, AlertCircle, Check } from 'lucide-react';
import AuthLayout from '../components/auth/AuthLayout';
import FormField from '../components/auth/FormField';
import Spinner from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage, getFieldErrors } from '../api/axiosClient';

// Mirrors the backend password policy so users get instant feedback.
const PASSWORD_RULES = [
  { test: (p) => p.length >= 8, label: 'At least 8 characters' },
  { test: (p) => /[a-z]/.test(p), label: 'One lowercase letter' },
  { test: (p) => /[A-Z]/.test(p), label: 'One uppercase letter' },
  { test: (p) => /[0-9]/.test(p), label: 'One number' },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '', acceptTerms: false, marketingOptIn: false });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setErrors((er) => ({ ...er, [e.target.name]: undefined }));
  };

  const validate = () => {
    const er = {};
    if (form.name.trim().length < 2) er.name = 'Please enter your full name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) er.email = 'Please enter a valid email';
    if (form.phone && !/^\+?[0-9\s-]{7,20}$/.test(form.phone)) er.phone = 'Please enter a valid phone number';
    if (!PASSWORD_RULES.every((r) => r.test(form.password))) er.password = 'Password does not meet the requirements';
    if (form.confirm !== form.password) er.confirm = 'Passwords do not match';
    if (!form.acceptTerms) er.acceptTerms = 'Please accept the Terms of Service and Privacy Policy to continue';
    return er;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const er = validate();
    setErrors(er);
    if (Object.keys(er).length) return;

    setSubmitting(true);
    setFormError('');
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        acceptTerms: form.acceptTerms,
        marketingOptIn: form.marketingOptIn,
        ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
      });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="Get started in under a minute. No credit card required.">
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {formError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {formError}
          </div>
        )}
        <FormField label="Full name" name="name" icon={User} value={form.name} onChange={onChange} error={errors.name} autoComplete="name" placeholder="Ali Khan" />
        <FormField label="Email address" name="email" type="email" icon={Mail} value={form.email} onChange={onChange} error={errors.email} autoComplete="email" placeholder="you@example.com" />
        <FormField label="Phone (optional)" name="phone" type="tel" icon={Phone} value={form.phone} onChange={onChange} error={errors.phone} autoComplete="tel" placeholder="+92 300 1234567" />
        <div>
          <FormField label="Password" name="password" type="password" icon={Lock} value={form.password} onChange={onChange} error={errors.password} autoComplete="new-password" placeholder="Create a strong password" />
          <ul className="mt-2 grid grid-cols-2 gap-1.5">
            {PASSWORD_RULES.map((r) => {
              const ok = r.test(form.password);
              return (
                <li key={r.label} className={`flex items-center gap-1.5 text-xs ${ok ? 'text-brand-600' : 'text-slate-400'}`}>
                  <Check className={`h-3.5 w-3.5 ${ok ? 'opacity-100' : 'opacity-40'}`} strokeWidth={3} /> {r.label}
                </li>
              );
            })}
          </ul>
        </div>
        <FormField label="Confirm password" name="confirm" type="password" icon={Lock} value={form.confirm} onChange={onChange} error={errors.confirm} autoComplete="new-password" placeholder="Repeat your password" />

        {/* Consent: required terms acceptance + separate, unticked marketing opt-in (GDPR Art. 7) */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <label className="flex items-start gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              name="acceptTerms"
              checked={form.acceptTerms}
              onChange={(e) => { setForm((f) => ({ ...f, acceptTerms: e.target.checked })); setErrors((er) => ({ ...er, acceptTerms: undefined })); }}
              className="mt-0.5 h-4 w-4 shrink-0 accent-brand-500"
              aria-invalid={Boolean(errors.acceptTerms)}
            />
            <span>
              I agree to the <Link to="/terms" target="_blank" className="font-semibold text-brand-600 hover:underline">Terms of Service</Link> and have read the{' '}
              <Link to="/privacy-policy" target="_blank" className="font-semibold text-brand-600 hover:underline">Privacy Policy</Link>. <span className="text-red-500">*</span>
            </span>
          </label>
          {errors.acceptTerms && <p className="pl-7 text-xs font-medium text-red-600">{errors.acceptTerms}</p>}
          <label className="flex items-start gap-3 text-sm text-slate-700">
            <input type="checkbox" name="marketingOptIn" checked={form.marketingOptIn} onChange={(e) => setForm((f) => ({ ...f, marketingOptIn: e.target.checked }))} className="mt-0.5 h-4 w-4 shrink-0 accent-brand-500" />
            <span>Send me offers and hosting tips by email (optional, unsubscribe any time).</span>
          </label>
        </div>

        <button type="submit" className="btn-primary w-full py-3" disabled={submitting}>
          {submitting ? <Spinner className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
          {submitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="mt-8 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link to="/login" state={location.state} className="font-semibold text-brand-600 hover:text-brand-700">Log in</Link>
      </p>
    </AuthLayout>
  );
}

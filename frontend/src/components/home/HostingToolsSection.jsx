import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Globe, Network, Lock, CheckCircle2, XCircle, Clock, AlertTriangle, ShieldCheck, ArrowRight } from 'lucide-react';
import SectionHeading from '../ui/SectionHeading';
import Spinner from '../ui/Spinner';
import { isValidDomain, normalizeDomain } from '../../utils/format';
import { simulateWhois, simulateDnsPropagation, simulateSsl, DNS_LOCATIONS, DNS_RECORD_TYPES } from '../../utils/toolSimulators';

const TOOLS = [
  { key: 'whois', label: 'WHOIS Lookup', icon: Globe, desc: 'See who owns a domain, its registrar, and when it expires.' },
  { key: 'dns', label: 'DNS Checker', icon: Network, desc: 'Check DNS propagation across global locations in real time.' },
  { key: 'ssl', label: 'SSL Checker', icon: Lock, desc: 'Verify an SSL certificate’s validity, issuer and expiry.' },
];

function Field({ label, value, mono }) {
  return (
    <div className="rounded-xl bg-slate-50 px-4 py-3">
      <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</dt>
      <dd className={`mt-1 break-words text-sm font-semibold text-navy-900 ${mono ? 'font-mono' : ''}`}>{value}</dd>
    </div>
  );
}

function WhoisResult({ data }) {
  if (!data.registered) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-xl border border-brand-200 bg-brand-50 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-6 w-6 text-brand-600" />
          <div>
            <p className="font-bold text-navy-900">{data.domain} is not registered</p>
            <p className="text-sm text-slate-600">Good news, it may be available for you.</p>
          </div>
        </div>
        <Link to="/#domains" className="btn-primary">Register it <ArrowRight className="h-4 w-4" /></Link>
      </div>
    );
  }
  return (
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="Domain" value={data.domain} />
      <Field label="Registrar" value={data.registrar} />
      <Field label="DNSSEC" value={data.dnssec} />
      <Field label="Registered on" value={data.createdOn} />
      <Field label="Last updated" value={data.updatedOn} />
      <Field label="Expires on" value={data.expiresOn} />
      <div className="sm:col-span-2 lg:col-span-3"><Field label="Name servers" value={data.nameservers.join('  ·  ')} mono /></div>
      <div className="sm:col-span-2 lg:col-span-3"><Field label="Status" value={data.status.join(', ')} mono /></div>
    </dl>
  );
}

function DnsResult({ rows }) {
  const done = rows.filter(Boolean);
  const resolved = done.filter((r) => r.resolved).length;
  return (
    <div>
      <p className="mb-3 text-sm text-slate-600">
        Propagated to <span className="font-bold text-navy-900">{resolved}/{DNS_LOCATIONS.length}</span> locations
        {done.length < DNS_LOCATIONS.length && <Spinner className="ml-2 h-4 w-4 text-brand-500" />}
      </p>
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
        {DNS_LOCATIONS.map((loc, i) => {
          const r = rows[i];
          return (
            <li key={loc.city} className="flex items-center justify-between gap-4 bg-white px-4 py-3 text-sm">
              <span className="min-w-0">
                <span className="font-semibold text-navy-900">{loc.city}</span>
                <span className="text-slate-400">, {loc.country}</span>
              </span>
              {!r ? (
                <Spinner className="h-4 w-4 text-slate-400" />
              ) : r.resolved ? (
                <span className="flex min-w-0 items-center gap-2">
                  <code className="truncate rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{r.value}</code>
                  <span className="hidden text-xs text-slate-400 sm:inline">{r.ms}ms</span>
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-500" />
                </span>
              ) : (
                <span className="flex items-center gap-2 text-xs font-medium text-amber-600">
                  Propagating… <Clock className="h-5 w-5" />
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SslResult({ data }) {
  if (!data.hasSsl) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-xl border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <AlertTriangle className="h-6 w-6 text-red-500" />
          <div>
            <p className="font-bold text-navy-900">No SSL certificate found on {data.domain}</p>
            <p className="text-sm text-slate-600">Visitors will see a “Not secure” warning. All our plans include free SSL.</p>
          </div>
        </div>
        <Link to="/#pricing" className="btn-primary">Get free SSL</Link>
      </div>
    );
  }
  return (
    <div>
      <div className="mb-4 flex items-center gap-4 rounded-xl border border-brand-200 bg-brand-50 p-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-brand-500 font-display text-2xl font-extrabold text-white">{data.grade}</span>
        <div>
          <p className="flex items-center gap-2 font-bold text-navy-900">
            <ShieldCheck className="h-5 w-5 text-brand-600" /> Certificate is valid and trusted
          </p>
          <p className="text-sm text-slate-600">Expires in <span className="font-semibold">{data.daysRemaining} days</span> · {data.protocol}</p>
        </div>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Common name" value={data.commonName} />
        <Field label="Issuer" value={data.issuer} />
        <Field label="Key" value={data.keyType} />
        <Field label="Valid from" value={data.validFrom} />
        <Field label="Valid until" value={data.validTo} />
        <Field label="Chain" value={data.chainComplete ? 'Complete ✓' : 'Incomplete'} />
        <div className="sm:col-span-2 lg:col-span-3"><Field label="Subject alternative names" value={data.sans.join(', ')} mono /></div>
      </dl>
    </div>
  );
}

export default function HostingToolsSection() {
  const [tool, setTool] = useState('whois');
  const [domain, setDomain] = useState('');
  const [recordType, setRecordType] = useState('A');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null); // { tool, data }

  const switchTool = (key) => {
    setTool(key);
    setResult(null);
    setError('');
  };

  const run = async (e) => {
    e.preventDefault();
    const d = normalizeDomain(domain);
    if (!isValidDomain(d)) {
      setError('Please enter a valid domain, e.g. example.com.pk');
      return;
    }
    setError('');
    setLoading(true);
    try {
      if (tool === 'whois') setResult({ tool, data: await simulateWhois(d) });
      if (tool === 'ssl') setResult({ tool, data: await simulateSsl(d) });
      if (tool === 'dns') {
        setResult({ tool, data: Array(DNS_LOCATIONS.length).fill(null) });
        setLoading(false);
        await simulateDnsPropagation(d, recordType, (i, r) =>
          setResult((prev) => (prev?.tool === 'dns' ? { tool, data: prev.data.map((x, j) => (j === i ? r : x)) } : prev))
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const active = TOOLS.find((t) => t.key === tool);

  return (
    <section id="tools" className="scroll-mt-20 bg-white py-20 sm:py-24">
      <div className="container-page">
        <SectionHeading
          eyebrow="Free Tools"
          title="Free domain & hosting tools"
          subtitle="Handy utilities for webmasters: look up domain owners, check DNS propagation and verify SSL certificates instantly."
        />

        <div className="mx-auto mt-12 grid max-w-5xl gap-4 sm:grid-cols-3">
          {TOOLS.map((t) => {
            const Icon = t.icon;
            const selected = t.key === tool;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => switchTool(t.key)}
                className={`rounded-2xl border p-5 text-left transition ${
                  selected ? 'border-brand-500 bg-brand-50/50 ring-1 ring-brand-500' : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-card'
                }`}
                aria-pressed={selected}
              >
                <span className={`grid h-11 w-11 place-items-center rounded-xl ${selected ? 'bg-brand-500 text-white' : 'bg-slate-100 text-navy-900'}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-bold">{t.label}</h3>
                <p className="mt-1 text-sm text-slate-500">{t.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="card mx-auto mt-6 max-w-5xl p-6 sm:p-8">
          <form onSubmit={run} className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="Enter a domain, e.g. example.com.pk"
                className={`input py-3 pl-12 ${error ? 'input-error' : ''}`}
                aria-label={`${active.label} domain`}
                spellCheck="false"
              />
            </div>
            {tool === 'dns' && (
              <select value={recordType} onChange={(e) => setRecordType(e.target.value)} className="input py-3 sm:w-32" aria-label="Record type">
                {DNS_RECORD_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            )}
            <button type="submit" className="btn-electric py-3 sm:px-8" disabled={loading}>
              {loading ? <Spinner className="h-5 w-5" /> : <active.icon className="h-5 w-5" />}
              {tool === 'whois' ? 'Lookup' : 'Check'}
            </button>
          </form>
          {error && <p className="mt-2 flex items-center gap-1.5 text-sm text-red-600"><XCircle className="h-4 w-4" /> {error}</p>}

          {result && result.tool === tool && (
            <div className="mt-6 animate-fade-in-up">
              {tool === 'whois' && <WhoisResult data={result.data} />}
              {tool === 'dns' && <DnsResult rows={result.data} />}
              {tool === 'ssl' && <SslResult data={result.data} />}
            </div>
          )}

          <p className="mt-6 text-center text-xs text-slate-400">Demo tools: results are simulated for illustration.</p>
        </div>
      </div>
    </section>
  );
}

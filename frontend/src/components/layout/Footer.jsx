import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Clock, MessageCircle, Facebook, Instagram, Linkedin, Youtube, Twitter, ShieldCheck } from 'lucide-react';
import Logo from '../ui/Logo';
import { useSite } from '../../context/SiteContext';
import { useConsent } from '../../context/ConsentContext';
import { FOOTER_COLUMNS, PAYMENT_METHODS } from '../../data/content';
import { asObject, asString } from '../../utils/format';

const SOCIAL_ICONS = { facebook: Facebook, instagram: Instagram, linkedin: Linkedin, youtube: Youtube, x: Twitter, twitter: Twitter };

export default function Footer() {
  const { config } = useSite();
  const { openPreferences } = useConsent();
  const phone = asString(config.supportPhone);
  const email = asString(config.supportEmail);
  const whatsapp = asString(config.whatsappNumber);
  const address = asString(config.officeAddress, 'Lahore, Punjab, Pakistan');
  const hours = asString(config.supportHours, '24/7/365');
  const socials = Object.entries(asObject(config.socialLinks)).filter(
    ([name, url]) => SOCIAL_ICONS[name] && typeof url === 'string' && /^https?:\/\//.test(url)
  );

  return (
    <footer className="bg-navy-900 text-slate-400">
      <div className="container-page grid gap-12 py-16 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Logo light />
          <p className="mt-5 max-w-sm text-sm leading-relaxed">
            Fast, secure and affordable web hosting, Cloud VPS and .pk domains, with local support and PKR billing for Pakistani businesses.
          </p>
          <ul className="mt-6 space-y-3 text-sm">
            <li className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" /> {address}
            </li>
            {phone && (
              <li className="flex items-center gap-3">
                <Phone className="h-4 w-4 shrink-0 text-brand-500" />
                <a href={`tel:${phone.replace(/\s/g, '')}`} className="hover:text-white">{phone}</a>
              </li>
            )}
            {whatsapp && (
              <li className="flex items-center gap-3">
                <MessageCircle className="h-4 w-4 shrink-0 text-brand-500" />
                <a href={`https://wa.me/${whatsapp.replace(/[^\d]/g, '')}`} target="_blank" rel="noreferrer" className="hover:text-white">
                  WhatsApp: {whatsapp}
                </a>
              </li>
            )}
            {email && (
              <li className="flex items-center gap-3">
                <Mail className="h-4 w-4 shrink-0 text-brand-500" />
                <a href={`mailto:${email}`} className="hover:text-white">{email}</a>
              </li>
            )}
            <li className="flex items-center gap-3">
              <Clock className="h-4 w-4 shrink-0 text-brand-500" /> Support: {hours}
            </li>
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8">
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">{col.title}</h3>
              <ul className="mt-4 space-y-3 text-sm">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link to={l.to} className="transition hover:text-brand-400">{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-5 py-6 md:flex-row">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <ShieldCheck className="h-4 w-4 text-brand-500" />
            <span className="mr-1 text-xs">We accept:</span>
            {PAYMENT_METHODS.map((m) => (
              <span key={m} className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-semibold text-slate-300">
                {m}
              </span>
            ))}
          </div>

          {socials.length > 0 && (
            <div className="flex items-center gap-2">
              {socials.map(([name, url]) => {
                const Icon = SOCIAL_ICONS[name];
                return (
                  <a key={name} href={url} target="_blank" rel="noreferrer" aria-label={name} className="rounded-lg p-2 hover:bg-white/10 hover:text-white">
                    <Icon className="h-4 w-4" />
                  </a>
                );
              })}
            </div>
          )}

          <div className="flex flex-col items-center gap-2 md:items-end">
            <nav className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs" aria-label="Legal">
              <Link to="/privacy-policy" className="hover:text-white">Privacy Policy</Link>
              <Link to="/cookie-policy" className="hover:text-white">Cookie Policy</Link>
              <Link to="/terms" className="hover:text-white">Terms of Service</Link>
              <Link to="/status" className="hover:text-white">System Status</Link>
              <button type="button" onClick={openPreferences} className="hover:text-white">Cookie settings</button>
            </nav>
            <p className="text-xs">{asString(config.footerText, `© ${new Date().getFullYear()} PKHosting. All rights reserved.`)}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

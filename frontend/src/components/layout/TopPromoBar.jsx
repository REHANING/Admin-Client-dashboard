import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Megaphone, X, Clock, Wrench } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { useConsent } from '../../context/ConsentContext';
import { asBool, asString } from '../../utils/format';

const useCountdown = (isoDate) => {
  const target = isoDate ? Date.parse(isoDate) : NaN;
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!Number.isFinite(target) || target <= Date.now()) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [target]);

  if (!Number.isFinite(target) || target <= now) return null;
  const s = Math.floor((target - now) / 1000);
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
};

const pad = (n) => String(n).padStart(2, '0');

export default function TopPromoBar() {
  const { config } = useSite();
  const { hasConsent } = useConsent();
  const promoText = asBool(config.promoBannerActive, true) ? asString(config.promoBannerText) : '';
  const promoLink = asString(config.promoBannerLink, '/#pricing');
  const countdown = useCountdown(asString(config.promoEndsAt));
  const dismissKey = `pk_promo_dismissed:${promoText}`;
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem(dismissKey) === '1');

  const showAnnouncement = asBool(config.announcementActive) && asString(config.announcementText);
  const maintenance = asBool(config.maintenanceMode);

  // Remembering the dismissal is a "preferences" use of storage → only with consent.
  const dismiss = () => {
    if (hasConsent('preferences')) sessionStorage.setItem(dismissKey, '1');
    setDismissed(true);
  };

  return (
    <>
      {maintenance && (
        <div className="bg-amber-500 px-4 py-2 text-center text-sm font-semibold text-navy-900">
          <Wrench className="mr-2 inline h-4 w-4" />
          Scheduled maintenance in progress. Some services may be briefly unavailable.
        </div>
      )}

      {promoText && !dismissed && (
        <div className="relative bg-gradient-to-r from-navy-900 via-[#0b3b3a] to-navy-900 text-white">
          <div className="container-page flex flex-wrap items-center justify-center gap-x-4 gap-y-1 py-2.5 pr-10 text-center text-sm">
            <span className="badge bg-brand-500 text-white">
              <Megaphone className="h-3 w-3" /> OFFER
            </span>
            <Link to={promoLink} className="font-medium hover:text-brand-400">
              {promoText}
            </Link>
            {countdown && (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-brand-400" aria-label="Offer ends in">
                <Clock className="h-3.5 w-3.5" />
                {countdown.d}d {pad(countdown.h)}:{pad(countdown.m)}:{pad(countdown.s)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={dismiss}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Dismiss offer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {showAnnouncement && (
        <div className="border-b border-electric-600/20 bg-electric-50 px-4 py-2 text-center text-sm font-medium text-electric-700">
          {config.announcementText}
        </div>
      )}
    </>
  );
}

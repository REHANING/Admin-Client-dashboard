import { Link } from 'react-router-dom';
import { Server } from 'lucide-react';
import { useSiteConfig } from '../../context/SiteContext';

/** Text logo built from SiteConfig.siteName, so the brand name is CMS-editable. */
export default function Logo({ light = false, className = '' }) {
  const siteName = useSiteConfig('siteName', 'PKHosting');
  // "PKHosting" → "PK" + "Hosting" for two-tone styling; other names render plainly.
  const match = /^([A-Z]{2,3})(.+)$/.exec(siteName);

  return (
    <Link to="/" className={`group flex items-center gap-2.5 ${className}`} aria-label={`${siteName} home`}>
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-electric-600 shadow-lg shadow-brand-500/20 transition group-hover:scale-105">
        <Server className="h-5 w-5 text-white" strokeWidth={2.4} />
      </span>
      <span className={`font-display text-xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-navy-900'}`}>
        {match ? (
          <>
            <span className="text-brand-500">{match[1]}</span>
            {match[2]}
          </>
        ) : (
          siteName
        )}
      </span>
    </Link>
  );
}

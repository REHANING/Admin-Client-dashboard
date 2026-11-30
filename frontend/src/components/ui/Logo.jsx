import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Server } from 'lucide-react';
import { useSiteConfig } from '../../context/SiteContext';

/**
 * Official PKHosting.com logo (from https://pkhosting.com/brand/).
 *   light = true  → white-text version for dark backgrounds
 *   light = false → charcoal-text version for light backgrounds
 * Falls back to a text logo if the image ever fails to load.
 */
export default function Logo({ light = false, className = '', size = 'md' }) {
  const siteName = useSiteConfig('siteName', 'PKHosting');
  const [failed, setFailed] = useState(false);
  // Logo files are trimmed to the artwork (aspect ≈ 5.6 : 1).
  const height = { sm: 'h-5', md: 'h-7', lg: 'h-9' }[size];

  return (
    <Link to="/" className={`group flex shrink-0 items-center ${className}`} aria-label={`${siteName} home`}>
      {!failed ? (
        <img
          src={light ? '/brand/logo-horizontal-light.png' : '/brand/logo-horizontal-dark.png'}
          alt={siteName}
          className={`${height} w-auto transition group-hover:opacity-90`}
          width="157"
          height="28"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#1BA84B]"><Server className="h-4 w-4 text-white" /></span>
          <span className={`font-display text-xl font-extrabold ${light ? 'text-white' : 'text-navy-900'}`}>{siteName}</span>
        </span>
      )}
    </Link>
  );
}

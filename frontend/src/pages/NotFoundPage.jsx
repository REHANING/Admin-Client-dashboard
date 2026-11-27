import { Link } from 'react-router-dom';
import { Home, Search } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="grid min-h-[60vh] place-items-center bg-slate-50 px-4 py-20 text-center">
      <div>
        <p className="font-display text-7xl font-extrabold text-brand-500">404</p>
        <h1 className="mt-4 text-2xl font-extrabold">This page doesn&apos;t exist</h1>
        <p className="mt-2 text-slate-600">But your perfect domain might. Let&apos;s get you back on track.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn-primary"><Home className="h-4 w-4" /> Back home</Link>
          <Link to="/#domains" className="btn-outline"><Search className="h-4 w-4" /> Search domains</Link>
        </div>
      </div>
    </div>
  );
}

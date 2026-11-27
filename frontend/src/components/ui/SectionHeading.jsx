export default function SectionHeading({ eyebrow, title, subtitle, light = false, className = '' }) {
  return (
    <div className={`mx-auto max-w-3xl text-center ${className}`}>
      {eyebrow && (
        <span className={light ? 'eyebrow bg-white/10 text-brand-400' : 'eyebrow'}>{eyebrow}</span>
      )}
      <h2 className={`mt-4 text-3xl font-extrabold sm:text-4xl ${light ? 'text-white' : ''}`}>{title}</h2>
      {subtitle && <p className={`mt-4 text-lg ${light ? 'text-slate-300' : 'text-slate-600'}`}>{subtitle}</p>}
    </div>
  );
}

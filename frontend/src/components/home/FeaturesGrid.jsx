import SectionHeading from '../ui/SectionHeading';
import { FEATURES } from '../../data/content';

export default function FeaturesGrid() {
  return (
    <section id="features" className="scroll-mt-20 bg-white py-20 sm:py-24">
      <div className="container-page">
        <SectionHeading
          eyebrow="Features"
          title="Everything you need to succeed online"
          subtitle="Enterprise-grade infrastructure and tools included with every plan, at no extra cost."
        />

        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div
              key={title}
              className="group rounded-2xl border border-slate-200 bg-white p-6 transition duration-300 hover:-translate-y-1 hover:border-brand-500/40 hover:shadow-card-hover"
            >
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-brand-50 to-electric-50 text-brand-600 ring-1 ring-brand-100 transition group-hover:from-brand-500 group-hover:to-electric-600 group-hover:text-white">
                <Icon className="h-6 w-6" />
              </span>
              <h3 className="mt-5 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

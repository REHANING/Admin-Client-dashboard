import { useState } from 'react';
import { Star, Quote, Plus, Minus, MessageCircle, Phone, Mail } from 'lucide-react';
import SectionHeading from '../ui/SectionHeading';
import { useSite } from '../../context/SiteContext';
import { FAQS, TESTIMONIALS } from '../../data/content';
import { asString } from '../../utils/format';

function FaqItem({ q, a, open, onToggle, id }) {
  return (
    <div className={`rounded-2xl border bg-white transition ${open ? 'border-brand-500/50 shadow-card' : 'border-slate-200'}`}>
      <h3>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`faq-${id}`}
          className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left font-display text-base font-semibold text-navy-900"
        >
          {q}
          <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full transition ${open ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-600'}`}>
            {open ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </span>
        </button>
      </h3>
      <div id={`faq-${id}`} role="region" hidden={!open} className="px-6 pb-5 text-sm leading-relaxed text-slate-600">
        {a}
      </div>
    </div>
  );
}

export default function TestimonialsAndFAQ() {
  const { config } = useSite();
  const [openIndex, setOpenIndex] = useState(0);
  const phone = asString(config.supportPhone);
  const email = asString(config.supportEmail);
  const whatsapp = asString(config.whatsappNumber);

  return (
    <>
      <section id="testimonials" className="scroll-mt-20 bg-slate-50 py-20 sm:py-24">
        <div className="container-page">
          <SectionHeading eyebrow="Testimonials" title="Loved by businesses across Pakistan" subtitle="From Lahore to Karachi, thousands of websites run faster on our servers." />
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <figure key={t.name} className="card relative flex flex-col p-7">
                <Quote className="absolute right-6 top-6 h-8 w-8 text-brand-100" />
                <div className="flex gap-0.5" aria-label={`${t.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className={`h-4 w-4 ${i < t.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`} />
                  ))}
                </div>
                <blockquote className="mt-4 flex-1 text-slate-700">“{t.text}”</blockquote>
                <figcaption className="mt-6 flex items-center gap-3 border-t border-slate-100 pt-5">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-electric-600 font-bold text-white">
                    {t.name.charAt(0)}
                  </span>
                  <span>
                    <span className="block font-semibold text-navy-900">{t.name}</span>
                    <span className="block text-xs text-slate-500">{t.role} · {t.city}</span>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="scroll-mt-20 bg-white py-20 sm:py-24">
        <div className="container-page grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <span className="eyebrow">FAQ</span>
            <h2 className="mt-4 text-3xl font-extrabold sm:text-4xl">Frequently asked questions</h2>
            <p className="mt-4 text-slate-600">Can’t find what you’re looking for? Our local support team is available around the clock.</p>
            <div className="mt-8 space-y-3">
              {whatsapp && (
                <a href={`https://wa.me/${whatsapp.replace(/[^\d]/g, '')}`} target="_blank" rel="noreferrer" className="btn-primary w-full justify-start">
                  <MessageCircle className="h-5 w-5" /> Chat on WhatsApp
                </a>
              )}
              {phone && (
                <a href={`tel:${phone.replace(/\s/g, '')}`} className="btn-outline w-full justify-start">
                  <Phone className="h-5 w-5" /> {phone}
                </a>
              )}
              {email && (
                <a href={`mailto:${email}`} className="btn-outline w-full justify-start">
                  <Mail className="h-5 w-5" /> {email}
                </a>
              )}
            </div>
          </div>
          <div className="space-y-3 lg:col-span-8">
            {FAQS.map((f, i) => (
              <FaqItem key={f.q} id={i} q={f.q} a={f.a} open={openIndex === i} onToggle={() => setOpenIndex(openIndex === i ? -1 : i)} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

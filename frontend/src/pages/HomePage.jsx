import SafeSection from '../components/ui/SafeSection';
import HeroDomainSearch from '../components/home/HeroDomainSearch';
import PricingPlansSection from '../components/home/PricingPlansSection';
import FeaturesGrid from '../components/home/FeaturesGrid';
import HostingToolsSection from '../components/home/HostingToolsSection';
import WhyPKHosting from '../components/home/WhyPKHosting';
import TestimonialsAndFAQ from '../components/home/TestimonialsAndFAQ';

/**
 * Sections are independent and each wrapped in an error boundary: reorder,
 * remove or add sections here without touching anything else.
 */
const SECTIONS = [
  ['hero', HeroDomainSearch],
  ['pricing', PricingPlansSection],
  ['features', FeaturesGrid],
  ['why', WhyPKHosting],
  ['tools', HostingToolsSection],
  ['testimonials-faq', TestimonialsAndFAQ],
];

export default function HomePage() {
  return (
    <>
      {SECTIONS.map(([name, Section]) => (
        <SafeSection key={name} name={name}>
          <Section />
        </SafeSection>
      ))}
    </>
  );
}

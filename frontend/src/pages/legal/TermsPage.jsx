import { Link } from 'react-router-dom';
import LegalLayout from './LegalLayout';
import { useSite } from '../../context/SiteContext';
import { asNumber, asString } from '../../utils/format';

/* Template terms that match the platform's behaviour. Have them legally reviewed before relying on them. */
export default function TermsPage() {
  const { config } = useSite();
  const company = asString(config.companyLegalName, 'PK Hosting');
  const days = asNumber(config.moneyBackDays, 30);

  const sections = [
    { id: 'agreement', title: 'Agreement', body: <p>By creating an account or ordering a service from {company}, you agree to these Terms and our <Link to="/privacy-policy">Privacy Policy</Link>.</p> },
    { id: 'services', title: 'Services', body: <p>We provide shared and WordPress hosting, Cloud VPS, domain registration, SSL certificates, backups and staging tools as described on our website at the time of purchase.</p> },
    {
      id: 'acceptable-use',
      title: 'Acceptable use',
      body: (
        <>
          <p>You must not use our services for anything unlawful, including content or activity prohibited under the Prevention of Electronic Crimes Act 2016 (PECA), such as:</p>
          <ul>
            <li>Unauthorised access to systems or data, malware, phishing or spam.</li>
            <li>Misusing other people’s identity information.</li>
            <li>Hosting content that is illegal in Pakistan.</li>
          </ul>
          <p>We may suspend services that break these rules, and we cooperate with lawful requests from authorities.</p>
        </>
      ),
    },
    { id: 'billing', title: 'Payments & renewals', body: <p>Prices are in Pakistani Rupees. Services renew automatically if auto-renew is on; you can turn it off in your Client Area. New hosting orders include a {days}-day money-back guarantee. Domain registrations are non-refundable once registered.</p> },
    { id: 'data', title: 'Your data', body: <p>You own your website content. You are responsible for any personal data you collect on your own website and for having your own privacy policy. We act as your processor for that data and only process it to provide the service.</p> },
    { id: 'liability', title: 'Liability', body: <p>We aim for high availability but can’t guarantee uninterrupted service. To the extent permitted by law, our liability is limited to the fees you paid for the affected service in the previous 12 months.</p> },
    { id: 'law', title: 'Governing law', body: <p>These Terms are governed by the laws of Pakistan. The courts of Lahore have jurisdiction.</p> },
  ];

  return <LegalLayout title="Terms of Service" intro={<p>These Terms explain the rules for using {company}’s website and services.</p>} sections={sections} />;
}

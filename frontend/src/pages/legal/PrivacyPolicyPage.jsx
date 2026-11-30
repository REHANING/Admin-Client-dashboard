import { Link } from 'react-router-dom';
import LegalLayout from './LegalLayout';
import { useSite } from '../../context/SiteContext';
import { asString } from '../../utils/format';

/*
 * NOTE FOR THE BUSINESS: this policy text is a technically accurate template
 * that matches what the platform actually does. Have it reviewed by a qualified
 * lawyer before relying on it as your official legal policy.
 */
export default function PrivacyPolicyPage() {
  const { config } = useSite();
  const company = asString(config.companyLegalName, 'PK Hosting');
  const email = asString(config.privacyContactEmail, 'privacy@pkhosting.com');
  const address = asString(config.officeAddress, 'Lahore, Punjab, Pakistan');

  const sections = [
    {
      id: 'who-we-are',
      title: 'Who we are',
      body: (
        <p>
          {company} (“we”, “us”) provides web hosting, domain registration and related services from {address}. We are the controller of the personal
          data described in this policy. Contact our privacy team at <a href={`mailto:${email}`}>{email}</a>.
        </p>
      ),
    },
    {
      id: 'data-we-collect',
      title: 'Personal data we collect',
      body: (
        <ul>
          <li><strong>Account data:</strong> name, email address, optional phone number and a securely hashed password (we never store your password in readable form).</li>
          <li><strong>Service data:</strong> domains, hosting plans, resource usage, backups, staging environments and deployment history.</li>
          <li><strong>Billing data:</strong> order amounts, dates and billing cycles. Card and mobile-wallet details are processed by the payment provider and are not stored on our servers.</li>
          <li><strong>Consent records:</strong> your cookie choices, the policy version you saw, the time, and a <em>one-way hash</em> of your IP address (we cannot recover your IP from it).</li>
          <li><strong>Cookies & local storage:</strong> see our <Link to="/cookie-policy">Cookie Policy</Link>.</li>
        </ul>
      ),
    },
    {
      id: 'why',
      title: 'Why we use it (legal bases)',
      body: (
        <ul>
          <li><strong>To provide our services</strong>, e.g. creating your account, running your hosting and registering domains (performance of a contract).</li>
          <li><strong>To meet legal obligations</strong>, e.g. keeping invoices for tax purposes and responding to lawful requests.</li>
          <li><strong>To keep services secure</strong>, e.g. preventing abuse and fraud (legitimate interests).</li>
          <li><strong>With your consent</strong>: optional cookies and marketing emails. You can withdraw consent at any time, which doesn’t affect earlier processing.</li>
        </ul>
      ),
    },
    {
      id: 'sharing',
      title: 'Who we share it with',
      body: (
        <>
          <p>We never sell your personal data. We share it only where needed to deliver the service:</p>
          <ul>
            <li>Domain registries and registrars (e.g. PKNIC for .pk domains), which require registrant details.</li>
            <li>Payment providers (e.g. JazzCash, EasyPaisa, banks and card processors) to take payments.</li>
            <li>Authorities, only when legally required (for example a valid request under Pakistani law).</li>
          </ul>
        </>
      ),
    },
    {
      id: 'retention',
      title: 'How long we keep it',
      body: (
        <ul>
          <li>Account and service data: while your account is active.</li>
          <li>Billing records: for as long as tax law requires. When you delete your account, they are kept only in anonymised form.</li>
          <li>Cookie-consent records: 25 months, then deleted automatically.</li>
          <li>Server request logs: kept without IP addresses, browser details or query strings.</li>
        </ul>
      ),
    },
    {
      id: 'your-rights',
      title: 'Your rights',
      body: (
        <>
          <p>Depending on where you live (including under the EU GDPR), you have the right to:</p>
          <ul>
            <li><strong>Access & portability:</strong> download all your data as a JSON file from <Link to="/dashboard/privacy">Client Area → Privacy & Data</Link>.</li>
            <li><strong>Correction:</strong> update your profile at any time.</li>
            <li><strong>Erasure:</strong> delete your account from the same page.</li>
            <li><strong>Object to marketing:</strong> turn marketing emails off at any time.</li>
            <li><strong>Withdraw cookie consent:</strong> use “Cookie settings” in the footer.</li>
            <li><strong>Complain</strong> to your local data-protection authority.</li>
          </ul>
          <p>You can also email <a href={`mailto:${email}`}>{email}</a>. We reply within 30 days.</p>
        </>
      ),
    },
    {
      id: 'pakistan',
      title: 'Pakistan: PECA 2016',
      body: (
        <p>
          We handle identity information in line with the Prevention of Electronic Crimes Act 2016 (PECA). We do not obtain, sell, transmit or use your
          identity information without authorisation, and we protect your data against unauthorised access, copying or transmission. Our practices
          also follow the principles of Pakistan’s proposed personal data protection law: consent, purpose limitation, security, and your right to access
          and erase your data. We disclose data to authorities only under a lawful order.
        </p>
      ),
    },
    {
      id: 'security',
      title: 'How we protect your data',
      body: (
        <p>
          Encrypted connections (HTTPS), hashed passwords, role-based access control, rate limiting and automatic sanitisation of customer data when a
          staging copy of your website is created (emails anonymised, payments disabled). Fonts are self-hosted, so loading our pages doesn’t share
          your IP address with font providers.
        </p>
      ),
    },
    {
      id: 'children',
      title: 'Children',
      body: <p>Our services are not intended for children. If you are under 18, please ask a parent or guardian to sign up for you.</p>,
    },
    {
      id: 'changes',
      title: 'Changes to this policy',
      body: <p>If we make significant changes, we will update the version number above and ask for your cookie consent again on your next visit.</p>,
    },
  ];

  return (
    <LegalLayout
      title="Privacy Policy"
      intro={<p>This policy explains what personal data {company} collects, why, how long we keep it and how you can control it. It applies to our website, Client Area and services.</p>}
      sections={sections}
    />
  );
}

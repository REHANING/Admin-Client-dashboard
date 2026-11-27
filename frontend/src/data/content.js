/**
 * Static marketing copy. Kept separate from components so it can later move
 * into SiteConfig (JSON settings) without touching any UI code.
 * Testimonials are SAMPLE content: replace with real customer reviews.
 */
import {
  Zap, ShieldCheck, Gauge, HardDrive, Headphones, RefreshCcw, Globe2, Layers,
  MapPin, BadgeCheck, Wallet, Rocket,
} from 'lucide-react';

export const NAV_LINKS = [
  { label: 'Web Hosting', to: '/#pricing-shared' },
  { label: 'WordPress Hosting', to: '/#pricing-wordpress' },
  { label: 'Cloud VPS', to: '/#pricing-vps' },
  { label: 'Domains', to: '/#domains' },
  { label: 'Free Tools', to: '/#tools' },
];

export const FEATURES = [
  { icon: Zap, title: 'LiteSpeed Web Servers', text: 'Up to 20x faster page loads than Apache, with built-in LiteSpeed Cache for WordPress.' },
  { icon: HardDrive, title: 'NVMe SSD Storage', text: 'Enterprise NVMe drives deliver blazing-fast database queries and file access.' },
  { icon: ShieldCheck, title: 'Free SSL Certificates', text: "Every site gets auto-renewing Let's Encrypt SSL. HTTPS out of the box." },
  { icon: Layers, title: '1-Click Staging', text: 'Clone your live site, test changes safely, then push to production in one click.' },
  { icon: RefreshCcw, title: 'Automatic Backups', text: 'Daily off-site backups with one-click restore, so your data is always safe.' },
  { icon: Gauge, title: 'cPanel Control Panel', text: 'The industry-standard panel to manage files, emails, databases and more.' },
  { icon: Globe2, title: 'Free Domain', text: 'Get a free domain for the first year with Business and Professional plans.' },
  { icon: Headphones, title: '24/7 Local Support', text: 'Real humans in Pakistan, ready to help over phone, WhatsApp and live chat.' },
];

export const WHY_REASONS = [
  { icon: MapPin, title: 'Built for Pakistan', text: 'Local billing in PKR with JazzCash, EasyPaisa, bank transfer and cards. No dollar surprises.' },
  { icon: BadgeCheck, title: 'PKNIC-accredited .pk domains', text: 'Register .pk, .com.pk and .org.pk domains instantly, managed from one dashboard.' },
  { icon: Wallet, title: 'Honest pricing', text: 'Transparent renewals and no hidden fees, backed by a money-back guarantee.' },
  { icon: Rocket, title: 'Developer friendly', text: 'SSH, Git, multiple PHP & Node.js versions, and 1-click staging deployments.' },
];

export const STATS = [
  { value: 'uptime', label: 'Uptime guarantee' },
  { value: '24/7', label: 'Local expert support' },
  { value: '< 1 min', label: 'Average setup time' },
  { value: 'moneyBack', label: 'Money-back guarantee' },
];

export const TESTIMONIALS = [
  { name: 'Ayesha K.', role: 'Online clothing store owner', city: 'Lahore', text: 'Moved my WooCommerce store here and page load times dropped dramatically. Support helped me migrate everything for free.', rating: 5 },
  { name: 'Hamza R.', role: 'Freelance web developer', city: 'Karachi', text: 'The 1-click staging is a game changer for client work. I test updates on staging and push live with zero downtime.', rating: 5 },
  { name: 'Fatima S.', role: 'NGO coordinator', city: 'Islamabad', text: 'Getting our .org.pk domain and hosting in one place, billed in rupees, made life so much easier for our small team.', rating: 5 },
];

export const FAQS = [
  { q: 'Which hosting plan is right for me?', a: 'Personal Hosting is perfect for a single blog or portfolio. Business Hosting suits growing businesses and online stores with up to 10 sites. Professional Hosting is built for high-traffic sites and agencies. Need root access? Choose Cloud VPS.' },
  { q: 'Do you offer free website migration?', a: 'Yes. Our team will migrate your existing website, databases and emails from your current host free of charge, with no downtime.' },
  { q: 'What payment methods do you accept?', a: 'We accept JazzCash, EasyPaisa, debit/credit cards and direct bank transfer, all billed in Pakistani Rupees (PKR).' },
  { q: 'Is SSL really free?', a: "Yes. Every hosting plan includes free, auto-renewing Let's Encrypt SSL certificates for all your domains." },
  { q: 'What is 1-click staging?', a: 'Staging creates a private copy of your live website where you can safely test themes, plugins or code changes. When you are happy, deploy the changes to your live site with one click.' },
  { q: 'Can I upgrade my plan later?', a: 'Absolutely. You can upgrade at any time from your client area and only pay the prorated difference.' },
];

export const FOOTER_COLUMNS = [
  {
    title: 'Hosting',
    links: [
      { label: 'Shared Web Hosting', to: '/#pricing-shared' },
      { label: 'WordPress Hosting', to: '/#pricing-wordpress' },
      { label: 'Cloud VPS', to: '/#pricing-vps' },
      { label: '1-Click Staging', to: '/#features' },
    ],
  },
  {
    title: 'Domains',
    links: [
      { label: 'Domain Search', to: '/#domains' },
      { label: '.pk Domains', to: '/#domains' },
      { label: 'WHOIS Lookup', to: '/#tools' },
      { label: 'DNS Checker', to: '/#tools' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'Why Us', to: '/#why' },
      { label: 'Testimonials', to: '/#testimonials' },
      { label: 'FAQ', to: '/#faq' },
      { label: 'Client Area', to: '/dashboard' },
    ],
  },
];

export const PAYMENT_METHODS = ['JazzCash', 'EasyPaisa', 'Visa', 'Mastercard', 'Bank Transfer'];

import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Truck, HelpCircle, FileText, ArrowRight, PackageCheck } from 'lucide-react';

const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || '';
const COMPANY_NAME = import.meta.env.VITE_COMPANY_NAME || 'MachoBeast Sports Nutrition';

const PAGE_CONTENT = {
  about: {
    icon: ShieldCheck,
    category: 'Company',
    title: `About ${COMPANY_NAME}`,
    summary: 'Performance sports nutrition catalog with server-verified pricing, atomic stock reservation, and transparent order tracking.',
    sections: [
      {
        heading: 'Storefront & Pricing Integrity',
        body: 'Every cart quote and order total is computed authoritatively on the server from active catalog entries and verified variants, preventing price tampering or stale stock checkout.',
      },
      {
        heading: 'Inventory & Fulfillment',
        body: 'Stock is reserved transactionally inside MongoDB replica-set transactions at checkout, and eligible Cash on Delivery cancellations restore stock immediately.',
      },
    ],
    cta: { label: 'Browse Catalog', to: '/shop' },
  },
  science: {
    icon: PackageCheck,
    category: 'Quality & Sourcing',
    title: 'Product Quality & Label Verification',
    summary: 'Guidance on inspecting supplement packaging, batch details, and nutritional information before consumption.',
    sections: [
      {
        heading: 'Verify Manufacturer Seals & Labels',
        body: 'Always inspect the tamper-evident seal, lot/batch code, manufacturing date, and expiry date on your delivered container. Independent laboratory certification is not implied unless printed by the manufacturer.',
      },
      {
        heading: 'Dietary & Allergen Guidance',
        body: 'Review ingredient lists and allergen notices directly on the physical product label before use, especially if you have dairy, soy, nut, or caffeine sensitivities.',
      },
    ],
    cta: { label: 'Explore Authorized Brands', to: '/brands' },
  },
  press: {
    icon: FileText,
    category: 'Announcements',
    title: 'Press & Announcements',
    summary: 'Official platform notices and release communications.',
    sections: [
      {
        heading: 'Media & Press Enquiries',
        body: SUPPORT_EMAIL
          ? `For press kits, brand partnerships, or official statements, contact ${SUPPORT_EMAIL}.`
          : 'No verified press releases are published on this storefront yet. Configure VITE_SUPPORT_EMAIL to display your official press contact.',
      },
    ],
    cta: { label: 'Return to Storefront', to: '/' },
  },
  affiliate: {
    icon: ArrowRight,
    category: 'Partner Programmes',
    title: 'Affiliate Programme',
    summary: 'Creator, trainer, and fitness community partnership details.',
    sections: [
      {
        heading: 'Programme Availability',
        body: SUPPORT_EMAIL
          ? `Affiliate onboarding terms and commission schedules are handled directly via ${SUPPORT_EMAIL}.`
          : 'Affiliate programme enrollment terms are managed by the store operator and are not open for self-serve sign-up on this storefront.',
      },
    ],
    cta: { label: 'Browse Brands', to: '/brands' },
  },
  fulfillment: {
    icon: Truck,
    category: 'Shipping & Delivery',
    title: 'Shipping & Fulfilment',
    summary: 'Transparent delivery rates, dispatch tracking, and priority shipping options.',
    sections: [
      {
        heading: 'Shipping Rates',
        body: 'Express delivery is free on qualifying orders of ₹999 or above and ₹70 on orders below ₹999. Optional Priority dispatch adds a ₹49 surcharge when selected at checkout.',
      },
      {
        heading: 'Tracking Your Package',
        body: 'Once dispatched, track your Order ID (MB-YYYY-...) or courier AWB number directly from the Orders page without exposing private delivery details publicly.',
      },
    ],
    cta: { label: 'Track an Order', to: '/orders' },
  },
  advertise: {
    icon: FileText,
    category: 'Partner Programmes',
    title: 'Brand Advertising',
    summary: 'Sponsored placements and featured brand campaigns.',
    sections: [
      {
        heading: 'Campaign Enquiries',
        body: SUPPORT_EMAIL
          ? `Brand campaign inquiries can be sent to ${SUPPORT_EMAIL}.`
          : 'Advertising placements are curated directly with brand partners. Configure VITE_SUPPORT_EMAIL to publish an advertising contact address.',
      },
    ],
    cta: { label: 'View Brands', to: '/brands' },
  },
  help: {
    icon: HelpCircle,
    category: 'Customer Support',
    title: 'Help & Customer Service',
    summary: 'Self-service order tracking, cancellations, and operator contact details.',
    sections: [
      {
        heading: 'Tracking & Cancellations',
        body: 'Visit the Orders page to view order status, track shipments by Order ID or AWB, and cancel eligible Cash on Delivery orders before dispatch.',
      },
      {
        heading: 'Support Contact',
        body: SUPPORT_EMAIL
          ? `Need assistance with a payment, damaged item, or delivery? Email ${SUPPORT_EMAIL} with your Order ID.`
          : 'Operator support email is configured via VITE_SUPPORT_EMAIL before commercial launch.',
      },
    ],
    cta: { label: 'Go to Orders & Tracking', to: '/orders' },
  },
  recalls: {
    icon: ShieldCheck,
    category: 'Safety',
    title: 'Recalls & Safety Alerts',
    summary: 'Manufacturer safety notices and product recall guidance.',
    sections: [
      {
        heading: 'Active Notices',
        body: 'No active manufacturer recall notices are published in this portal. Always cross-check batch numbers against official brand announcements if you suspect tampering or damage.',
      },
    ],
    cta: { label: 'Customer Support', to: '/help' },
  },
  protection: {
    icon: ShieldCheck,
    category: 'Buyer Protection',
    title: 'Purchase Protection',
    summary: 'Tamper-resistant pricing, signed payment verification, and order status safeguards.',
    sections: [
      {
        heading: 'Payment & Checkout Safeguards',
        body: 'Online payments are verified against captured gateway records and HMAC-signed webhooks. Duplicate checkout submissions use idempotency keys to prevent double charging.',
      },
      {
        heading: 'Eligible Cancellations',
        body: 'Unshipped Cash on Delivery orders can be cancelled from your Orders page with automatic inventory restoration. Paid orders requiring refunds are reconciled against payment records.',
      },
    ],
    cta: { label: 'View Your Orders', to: '/orders' },
  },
  conditions: {
    icon: FileText,
    category: 'Legal & Terms',
    title: 'Conditions of Use & Sale',
    summary: 'Commercial terms, pricing authority, and operator disclosures.',
    sections: [
      {
        heading: 'Pricing & Order Acceptance',
        body: 'Displayed prices and coupon discounts are validated server-side at the moment of checkout. Orders are confirmed only when inventory reservation succeeds and payment terms are met.',
      },
      {
        heading: 'Operator Disclosures',
        body: `Commercial seller identity, GST/tax registration, and jurisdiction terms must be published by ${COMPANY_NAME} prior to enabling live commercial orders.`,
      },
    ],
    cta: { label: 'Privacy Notice', to: '/privacy-policy.html', external: true },
  },
  ads: {
    icon: FileText,
    category: 'Privacy',
    title: 'Interest-Based Advertising',
    summary: 'Information about cookies, analytics, and advertising preferences.',
    sections: [
      {
        heading: 'Session & Preference Storage',
        body: 'This storefront uses essential cookies and local browser storage for authentication state, cart persistence, and checkout idempotency. Third-party ad tracking disclosures must be confirmed before enabling marketing tags.',
      },
    ],
    cta: { label: 'View Privacy Policy', to: '/privacy-policy.html', external: true },
  },
};

export function InformationPage({ pageKey }) {
  const page = PAGE_CONTENT[pageKey] || PAGE_CONTENT.about;
  const Icon = page.icon;

  return (
    <div className="bg-[#eaeded] min-h-[70vh] py-10 px-4">
      <div className="max-w-3xl mx-auto bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="bg-[#232f3e] text-white px-6 py-7">
          <div className="flex items-center gap-2 text-[#febd69] text-xs font-semibold uppercase tracking-wider mb-2">
            <Icon className="w-4 h-4" />
            <span>{page.category}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold">{page.title}</h1>
          <p className="text-sm text-gray-300 mt-2 leading-relaxed">{page.summary}</p>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {page.sections.map((section) => (
            <div key={section.heading} className="border-b border-gray-100 pb-5 last:border-b-0 last:pb-0">
              <h2 className="text-base font-bold text-[#0f1111] mb-1.5">{section.heading}</h2>
              <p className="text-sm text-[#374151] leading-relaxed">{section.body}</p>
            </div>
          ))}

          <div className="pt-4 flex flex-wrap items-center justify-between gap-4 border-t border-gray-200">
            <Link to="/shop" className="text-xs font-medium text-[#007185] hover:underline">
              ← Back to Storefront
            </Link>
            {page.cta &&
              (page.cta.external ? (
                <a
                  href={page.cta.to}
                  className="inline-flex items-center gap-2 bg-[#ffd814] hover:bg-[#f7ca00] text-[#0f1111] font-semibold text-xs px-4 py-2.5 rounded-lg transition-colors"
                >
                  <span>{page.cta.label}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              ) : (
                <Link
                  to={page.cta.to}
                  className="inline-flex items-center gap-2 bg-[#ffd814] hover:bg-[#f7ca00] text-[#0f1111] font-semibold text-xs px-4 py-2.5 rounded-lg transition-colors"
                >
                  <span>{page.cta.label}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export const INFORMATION_PAGE_KEYS = Object.keys(PAGE_CONTENT);
export default InformationPage;

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { Accordion } from '../components/Accordion';
import { HelpIcon } from '../components/HelpIcon';
import { helpHref } from '../lib/helpSections';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
  readMore?: { to: string; label: string };
}

interface FaqCategory {
  id: string;
  title: string;
  icon: string;
  items: FaqItem[];
}

const CATEGORIES: FaqCategory[] = [
  {
    id: 'faq-general',
    title: 'General',
    icon: 'info',
    items: [
      {
        id: 'faq-what-is-marketplace',
        question: 'What is FUSTECHHub Marketplace?',
        answer:
          'FUSTECHHub Marketplace is an independent student marketplace connected to FUSTECHHub. It lets students discover and order physical products, digital products, ebooks and online courses from other students and approved campus businesses. The Marketplace facilitates discovery, ordering, communication and order tracking.',
        readMore: { to: 'marketplace-guide', label: 'Read the Marketplace Guide' },
      },
      {
        id: 'faq-who-can-use',
        question: 'Who can use the Marketplace?',
        answer:
          'FUSTECHHub students can buy. FUSTECHHub Student Sellers and approved External Business Vendors can sell. External Business Vendors can list physical products only and require admin approval.',
        readMore: { to: 'marketplace-guide', label: 'Read the Marketplace Guide' },
      },
      {
        id: 'faq-affiliation',
        question: 'Is the Marketplace officially affiliated with FUSTECH or LASU?',
        answer:
          'No. FUSTECHHub Marketplace is an independent student marketplace and is not officially affiliated with FUSTECH or LASU.',
      },
      {
        id: 'faq-what-can-buy',
        question: 'What can I buy on the Marketplace?',
        answer:
          'You can browse and order physical products, digital products, ebooks and online courses. Physical products may be new, used or secondhand depending on the listing.',
        readMore: { to: 'marketplace-guide', label: 'Read the Marketplace Guide' },
      },
      {
        id: 'faq-verify-sellers',
        question: 'Does the Marketplace verify sellers?',
        answer:
          'Yes. Seller identity and WhatsApp contact details are verified. External Business Vendors must also receive admin approval before selling.',
        readMore: { to: 'marketplace-guide', label: 'Read the Marketplace Guide' },
      },
      {
        id: 'faq-physical-verified',
        question: 'Are all physical products verified?',
        answer:
          'No. Seller identity and WhatsApp details are verified, and all listings are reviewed before publication, but not every physical product is individually verified.',
        readMore: { to: 'orders-payments-delivery', label: 'See Orders, Payments & Delivery' },
      },
      {
        id: 'faq-contact-support',
        question: 'How can I contact Marketplace support?',
        answer:
          'You can contact the Marketplace team through the Contact page, or report a listing or seller directly. Admin reviews reports and order-related issues.',
        readMore: { to: 'complaints-and-support', label: 'Read Complaints & Support' },
      },
    ],
  },
  {
    id: 'faq-buying',
    title: 'Buying',
    icon: 'shopping_cart',
    items: [
      {
        id: 'faq-place-order',
        question: 'How do I place an order?',
        answer:
          'Sign in, browse listings, then click Order. This creates an order record in the Marketplace and opens WhatsApp with a prefilled message and order details for you to send to the seller. The seller also receives an automatic email with the order details.',
        readMore: { to: 'buyer-order-placement', label: 'Read the Buyer Guide' },
      },
      {
        id: 'faq-order-means-paid',
        question: 'Does placing an order mean I have paid?',
        answer:
          'No. Creating an order does not mean payment has been made or that the transaction is confirmed. You pay the seller directly, and the seller marks the order Paid only after actually receiving payment.',
        readMore: { to: 'buyer-payment', label: 'Read about payment' },
      },
      {
        id: 'faq-who-receives-payment',
        question: 'Who receives my payment?',
        answer:
          'The seller receives your payment directly. The Marketplace does not collect, hold or process buyer payments.',
        readMore: { to: 'buyer-payment', label: 'Read about payment' },
      },
      {
        id: 'faq-processes-payments',
        question: 'Does the Marketplace process payments?',
        answer:
          'No. The Marketplace does not collect, hold or process payments, and it does not provide a payment gateway. Buyers pay sellers directly.',
        readMore: { to: 'orders-payments-delivery', label: 'See Orders, Payments & Delivery' },
      },
      {
        id: 'faq-arrange-delivery',
        question: 'How do I arrange delivery or pickup?',
        answer:
          'The Marketplace does not provide delivery. You and the seller agree on pickup or delivery directly. The Marketplace may show predefined delivery areas or pickup locations configured by Admin, and sellers select delivery areas for their physical products.',
        readMore: { to: 'buyer-delivery', label: 'Read about delivery' },
      },
      {
        id: 'faq-unavailable',
        question: 'What happens if the seller says the product is unavailable?',
        answer:
          'You should not pay if the seller informs you that the product is unavailable. You may leave an unpaid order uncompleted, or contact Admin for help.',
        readMore: { to: 'buyer-cancellation', label: 'Read about cancellation' },
      },
      {
        id: 'faq-paid-seller-not-responding',
        question: 'What should I do if I have paid but the seller is not responding?',
        answer:
          'Contact Marketplace Admin for assistance. You may also contact the seller through their verified WhatsApp contact. The Marketplace does not promise automatic refunds.',
        readMore: { to: 'buyer-cancellation', label: 'Read about cancellation' },
      },
      {
        id: 'faq-confirm-completed',
        question: 'When should I confirm an order as completed?',
        answer:
          'Confirm collection or completion only after actually receiving the product. For digital products, confirm once you can access the product after the seller marks the order Paid.',
        readMore: { to: 'buyer-delivery', label: 'Read about delivery' },
      },
    ],
  },
  {
    id: 'faq-digital-products',
    title: 'Digital products',
    icon: 'play_lesson',
    items: [
      {
        id: 'faq-receive-digital',
        question: 'How do I receive a digital product or course?',
        answer:
          'After you place an order and the seller marks it Paid, the access link is automatically revealed in your order section. You also receive a payment confirmation email containing the access link.',
        readMore: { to: 'buyer-digital-access', label: 'Read about digital access' },
      },
      {
        id: 'faq-manual-link',
        question: 'Does the seller send the access link manually?',
        answer:
          'No. The system reveals the access link automatically after the seller marks the order Paid. Sellers do not need to send the link manually.',
        readMore: { to: 'digital-products', label: 'See Digital Products & Courses' },
      },
      {
        id: 'faq-link-broken',
        question: 'What happens if my access link does not work?',
        answer:
          'Contact Marketplace Admin first. Admin will contact the seller if necessary and help resolve the issue.',
        readMore: { to: 'digital-products', label: 'See Digital Products & Courses' },
      },
      {
        id: 'faq-digital-reviewed',
        question: 'Are digital products reviewed before publication?',
        answer:
          'Yes. All digital listings and their access links are reviewed by Admin before they are published.',
        readMore: { to: 'digital-products', label: 'See Digital Products & Courses' },
      },
    ],
  },
  {
    id: 'faq-selling',
    title: 'Selling',
    icon: 'sell',
    items: [
      {
        id: 'faq-who-can-sell',
        question: 'Who can sell on the Marketplace?',
        answer:
          'FUSTECHHub Student Sellers and approved External Business Vendors can sell. External Business Vendors must receive admin approval before selling.',
        readMore: { to: 'seller-guide', label: 'Read the Seller Guide' },
      },
      {
        id: 'faq-student-list',
        question: 'What can Student Sellers list?',
        answer:
          'Student Sellers can list physical products, digital products and ebooks, and online courses.',
        readMore: { to: 'seller-guide', label: 'Read the Seller Guide' },
      },
      {
        id: 'faq-vendor-list',
        question: 'What can External Business Vendors list?',
        answer:
          'External Business Vendors can list physical products only, and must receive admin approval before selling.',
        readMore: { to: 'seller-guide', label: 'Read the Seller Guide' },
      },
      {
        id: 'faq-why-review',
        question: 'Why does Admin review my product before publishing?',
        answer:
          'All listings must be reviewed and approved by the Marketplace Admin before becoming publicly visible. This keeps the Marketplace safe and ensures listings meet its requirements.',
        readMore: { to: 'seller-listing-approval', label: 'Read about listing approval' },
      },
      {
        id: 'faq-rejected',
        question: 'What happens if my product listing is rejected?',
        answer:
          'You can edit the rejected listing and resubmit it for review. Admin may reject a listing that does not meet Marketplace requirements.',
        readMore: { to: 'seller-listing-approval', label: 'Read about listing approval' },
      },
      {
        id: 'faq-edit-approved',
        question: 'Can I edit an approved listing?',
        answer:
          'Yes. If you edit an already-approved listing — including changing the price — the edited listing must go through review again before it becomes public.',
        readMore: { to: 'seller-listing-approval', label: 'Read about listing approval' },
      },
      {
        id: 'faq-mark-paid',
        question: 'When should I mark an order Paid?',
        answer:
          'Mark an order Paid only after payment is actually received. Never mark it Paid before payment has been received.',
        readMore: { to: 'seller-payment-confirmation', label: 'Read about payment confirmation' },
      },
      {
        id: 'faq-who-delivery',
        question: 'Who arranges delivery?',
        answer:
          'The seller arranges delivery or pickup with the buyer. The Marketplace does not provide delivery services.',
        readMore: { to: 'seller-order-fulfilment', label: 'Read the seller workflow' },
      },
      {
        id: 'faq-cannot-fulfil',
        question: 'What should I do if I cannot fulfil an order?',
        answer:
          'Inform the buyer and contact Marketplace Admin for assistance. Admin can help with buyer disputes, listing problems and order issues.',
        readMore: { to: 'complaints-and-support', label: 'Read Complaints & Support' },
      },
    ],
  },
  {
    id: 'faq-safety',
    title: 'Safety and support',
    icon: 'shield',
    items: [
      {
        id: 'faq-prohibited',
        question: 'What products are prohibited?',
        answer:
          'Illegal or prohibited products, goods prohibited by the school, misleading or fake listings, fraudulent activity and surprise or unrelated charges are not allowed.',
        readMore: { to: 'prohibited-products', label: 'Read Marketplace Rules' },
      },
      {
        id: 'faq-extra-charges',
        question: 'What should I do if a seller demands extra charges?',
        answer:
          'Sellers must not demand surprise or unrelated charges beyond the agreed product price and delivery charge. If a seller asks for extra or unrelated charges, contact Marketplace Admin and do not pay.',
        readMore: { to: 'prohibited-products', label: 'Read Marketplace Rules' },
      },
      {
        id: 'faq-report',
        question: 'How can I report a seller or listing?',
        answer:
          'Use the report feature on a listing, or contact Admin directly. Include verifiable evidence where possible. Admin reviews reports and may take moderation action.',
        readMore: { to: 'reporting-a-seller', label: 'Read about reporting' },
      },
      {
        id: 'faq-quality-guarantee',
        question: 'Does the Marketplace guarantee product quality?',
        answer:
          'No. The Marketplace does not guarantee the quality of every physical product. Seller identity and listings are verified, but individual physical products are not all individually verified.',
        readMore: { to: 'orders-payments-delivery', label: 'See Orders, Payments & Delivery' },
      },
      {
        id: 'faq-refunds',
        question: 'Does the Marketplace guarantee refunds?',
        answer:
          'No. The Marketplace does not promise automatic refunds and does not process payments. If you have a payment dispute, contact Marketplace Admin for assistance.',
        readMore: { to: 'buyer-cancellation', label: 'Read about cancellation' },
      },
      {
        id: 'faq-order-wrong',
        question: 'What should I do if an order goes wrong?',
        answer:
          'Contact Marketplace Admin for assistance and, where relevant, the seller. Admin reviews order-related issues and may intervene where appropriate. The Marketplace does not guarantee refunds.',
        readMore: { to: 'complaints-and-support', label: 'Read Complaints & Support' },
      },
    ],
  },
];

export default function FaqPage() {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CATEGORIES;
    return CATEGORIES.map((cat) => ({
      ...cat,
      items: cat.items.filter(
        (item) =>
          item.question.toLowerCase().includes(q) ||
          item.answer.toLowerCase().includes(q),
      ),
    })).filter((cat) => cat.items.length > 0);
  }, [query]);

  const totalCount = CATEGORIES.reduce((n, c) => n + c.items.length, 0);

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <p className="mb-1 font-label text-label-sm font-semibold uppercase tracking-wide text-electric-blue">
          Help & Support
        </p>
        <h1 className="font-headline text-[26px] font-semibold md:text-[30px]">Frequently asked questions</h1>
        <p className="mt-2 text-sm text-on-surface-variant">
          {totalCount} questions covering buying, selling, payments, delivery and digital products.
          Search or tap a question to expand the answer.
        </p>
      </header>

      <div className="relative mb-6">
        <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[20px] text-on-surface-variant" />
        <label className="sr-only" htmlFor="faq-search">Search FAQ</label>
        <input
          id="faq-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search questions..."
          className="field pl-11"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <Icon name="search_off" className="text-5xl text-on-surface-variant" />
          <p className="font-headline text-[18px] font-semibold">No questions found</p>
          <p className="text-sm text-on-surface-variant">
            Try a different word, or{' '}
            <Link to="/help-support" className="font-semibold text-electric-blue underline">browse Help & Support</Link>.
          </p>
        </div>
      ) : (
        <div className="space-y-10">
          {filtered.map((cat) => (
            <section key={cat.id} aria-labelledby={`${cat.id}-heading`}>
              <h2 id={`${cat.id}-heading`} className="mb-3 flex items-center gap-2 font-headline text-[18px] font-semibold">
                <Icon name={cat.icon} className="text-[22px] text-electric-blue" />
                {cat.title}
              </h2>
              <Accordion
                items={cat.items.map((item) => ({
                  id: item.id,
                  question: item.question,
                  answer: (
                    <>
                      {item.answer}
                      {item.readMore && (
                        <p className="mt-3">
                          <Link to={helpHref(item.readMore.to)} className="inline-flex items-center gap-1 font-semibold text-electric-blue underline">
                            {item.readMore.label}
                            <Icon name="open_in_new" className="text-[14px]" />
                          </Link>
                        </p>
                      )}
                    </>
                  ),
                }))}
              />
            </section>
          ))}
        </div>
      )}

      <div className="mt-10 flex flex-col items-center gap-3 rounded-2xl border border-outline-variant bg-surface-lowest p-6 text-center">
        <Icon name="contact_support" className="text-[40px] text-electric-blue" />
        <h2 className="font-headline text-[18px] font-semibold">Still have a question?</h2>
        <p className="max-w-md text-sm text-on-surface-variant">
          If you could not find the answer you need, the Marketplace team is happy to help.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link to="/contact" className="btn-primary">
            <Icon name="contact_support" className="text-[18px]" />
            Contact support
          </Link>
          <Link to="/help-support" className="btn-secondary">
            <Icon name="help" className="text-[18px]" />
            Help & Support
          </Link>
        </div>
        <p className="mt-1 text-xs text-on-surface-variant">
          <HelpIcon to="complaints-and-support" label="Complaints and support" />
        </p>
      </div>
    </div>
  );
}

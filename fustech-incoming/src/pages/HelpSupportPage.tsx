import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { HelpSidebar, HelpDropdown } from '../components/HelpNav';
import { Accordion } from '../components/Accordion';
import { HelpSection, InfoCard, DoesBox, StepList, Callout, BulletList } from '../components/HelpParts';
import { useHelpScroll } from '../lib/useHelpScroll';
import { HELP_SECTIONS } from '../lib/helpSections';

const MAIN_IDS = HELP_SECTIONS.map((s) => s.id);

/** A sub-section heading that carries its own stable id and scroll offset. */
function SubBlock({ id, heading, icon, children }: { id: string; heading: string; icon?: string; children: ReactNode }) {
  return (
    <div id={id} className="scroll-mt-28 mt-8 border-t border-outline-variant/60 pt-6 first:border-t-0 first:pt-0">
      <h3 className="mb-3 flex items-center gap-2 font-headline text-[17px] font-semibold">
        {icon && <Icon name={icon} className="text-[20px] text-electric-blue" />}
        {heading}
      </h3>
      {children}
    </div>
  );
}

export default function HelpSupportPage() {
  const { activeId, highlightId } = useHelpScroll(MAIN_IDS);

  return (
    <div>
      <header className="mb-8">
        <p className="mb-1 font-label text-label-sm font-semibold uppercase tracking-wide text-electric-blue">
          Help & Support
        </p>
        <h1 className="font-headline text-[26px] font-semibold md:text-[30px]">How FUSTECHHub Marketplace works</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-on-surface-variant">
          Everything you need to know about buying, selling, orders, payments, delivery and digital
          products — plus the rules that keep the Marketplace safe. Use the navigation to jump to a
          section, or browse below.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/faq" className="btn-primary">
            <Icon name="question_answer" className="text-[18px]" />
            Browse FAQ
          </Link>
          <Link to="/contact" className="btn-secondary">
            <Icon name="contact_support" className="text-[18px]" />
            Contact support
          </Link>
        </div>
      </header>

      <div className="flex gap-10">
        <HelpSidebar activeId={activeId} />

        <div className="min-w-0 flex-1">
          <div className="mb-8">
            <HelpDropdown activeId={activeId} />
          </div>

          <div className="max-w-3xl space-y-12">
            {/* 1. Marketplace Guide */}
            <HelpSection
              id="marketplace-guide"
              eyebrow="Start here"
              heading="Marketplace Guide"
              icon="storefront"
              highlight={highlightId === 'marketplace-guide'}
              intro="FUSTECHHub Marketplace is a student marketplace connected to FUSTECHHub. It helps students discover and order physical products, digital products, ebooks and online courses from other students and approved campus businesses."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <InfoCard icon="storefront" title="What the Marketplace does">
                  It facilitates discovery, ordering, communication and order tracking between buyers and sellers.
                </InfoCard>
                <InfoCard icon="group" title="Who can use it">
                  FUSTECHHub students can buy. Student Sellers and approved External Business Vendors can sell.
                </InfoCard>
              </div>

              <div className="mt-5">
                <DoesBox
                  does={[
                    'Helps buyers discover and browse approved listings.',
                    'Creates and tracks order records through the platform.',
                    'Connects buyers and sellers through verified WhatsApp contact.',
                    'Reviews and approves listings before they become public.',
                    'Provides admin support when something goes wrong.',
                  ]}
                  doesNot={[
                    'Collect, hold or process any payments.',
                    'Provide a delivery service.',
                    'Guarantee refunds or the quality of every physical product.',
                    'Operate as a payment processor or delivery company.',
                  ]}
                />
              </div>

              <div className="mt-5">
                <h3 className="mb-3 font-headline text-[15px] font-semibold">How the Marketplace works</h3>
                <BulletList
                  items={[
                    'The Marketplace is currently focused on FUSTECHHub students.',
                    'Buyers can discover and order physical products, digital products, ebooks and online courses.',
                    'Student Sellers can list physical products, digital products and online courses.',
                    'External Business Vendors can list physical products only and require admin approval.',
                    'All listings are reviewed and approved by the Marketplace Admin before becoming publicly visible.',
                    'Marketplace orders are tracked through the platform.',
                    'Buyers and sellers communicate directly, mainly through WhatsApp.',
                    'The Marketplace does not collect or process payments — buyers pay sellers directly.',
                    'The Marketplace does not provide delivery. Buyers and sellers arrange pickup or delivery themselves.',
                    'Seller identity and WhatsApp contact details are verified.',
                    'Not every physical product is individually verified.',
                    'All digital products and online courses, including their access links, are reviewed before publication.',
                  ]}
                />
              </div>

              <div className="mt-5">
                <Callout icon="verified" tone="info">
                  The Marketplace facilitates discovery, ordering, communication and order tracking. It is
                  <strong> not</strong> a payment processor or a delivery company.
                </Callout>
              </div>
            </HelpSection>

            {/* 2. Buyer Guide */}
            <HelpSection
              id="buyer-guide"
              eyebrow="For buyers"
              heading="Buyer Guide"
              icon="shopping_cart"
              highlight={highlightId === 'buyer-guide'}
              intro="A simple step-by-step guide to finding, ordering, paying for and collecting products on the Marketplace."
            >
              <SubBlock id="buyer-order-placement" heading="Finding and ordering products" icon="shopping_bag">
                <StepList
                  steps={[
                    { title: 'Sign in', body: 'Buyers must be logged in to place an order.' },
                    {
                      title: 'Browse and review',
                      body: 'Look through product listings and check the product details, price, availability, seller information and delivery options.',
                    },
                    {
                      title: 'Place an order',
                      body: 'Clicking Order (or Order on WhatsApp) creates an order record in the Marketplace and opens WhatsApp with a prefilled message and order details for you to send to the seller.',
                    },
                    {
                      title: 'Seller is notified',
                      body: 'The seller automatically receives an email containing the order details when the order is created.',
                    },
                  ]}
                />
                <div className="mt-4">
                  <Callout icon="info" tone="warning">
                    Creating an order does <strong>not</strong> mean payment has been made or that the
                    transaction is confirmed.
                  </Callout>
                </div>
              </SubBlock>

              <SubBlock id="buyer-payment" heading="Payment" icon="payments">
                <BulletList
                  items={[
                    'Buyers pay sellers directly.',
                    'The Marketplace does not collect, hold or process buyer payments.',
                    'An unpaid order remains in Waiting for Payment.',
                    'The seller should mark an order Paid only after actually receiving payment.',
                    'Do not pay if the seller informs you that the product is unavailable.',
                    'Communicate with sellers through their verified Marketplace WhatsApp contact.',
                  ]}
                />
                <div className="mt-4">
                  <Callout icon="do_not_disturb" tone="warning">
                    The Marketplace never asks you to pay through it. If anyone asks you to pay outside the
                    agreed process, contact Marketplace Admin.
                  </Callout>
                </div>
              </SubBlock>

              <SubBlock id="buyer-delivery" heading="Delivery and collection" icon="local_shipping">
                <BulletList
                  items={[
                    'The Marketplace does not provide delivery services.',
                    'You and the seller agree on pickup or delivery arrangements directly.',
                    'The Marketplace may display predefined delivery areas or pickup locations configured by Admin.',
                    'Sellers select delivery areas for applicable physical products.',
                    'You and the seller may agree on another suitable arrangement directly.',
                    'After payment, the seller arranges and completes delivery or handover.',
                    'The seller marks the order Delivered after handing over the product.',
                    'Confirm collection or completion only after actually receiving the product.',
                    'Admin may mark an order Delivered if the seller is inactive, but you remain responsible for confirming actual completion.',
                  ]}
                />
              </SubBlock>

              <SubBlock id="buyer-cancellation" heading="Cancellation and order problems" icon="undo">
                <BulletList
                  items={[
                    'You may leave unpaid orders uncompleted if you change your mind or the seller does not respond.',
                    'If you have paid and want to cancel, contact the Marketplace Admin/team for assistance and you may also contact the seller.',
                    'The Marketplace does not promise automatic refunds.',
                    'Contact Admin if you experience fraud, misleading listings, payment disputes or order problems.',
                  ]}
                />
              </SubBlock>

              <SubBlock id="buyer-digital-access" heading="Digital products and courses" icon="play_lesson">
                <BulletList
                  items={[
                    'Digital products and courses must be reviewed and approved by Admin.',
                    'Sellers upload their access links during listing creation.',
                    'Admin checks the listing and access link before approval.',
                    'Once you order and the seller marks the order Paid, the digital access link is automatically revealed in your order section.',
                    'You also receive a payment confirmation email containing the access link.',
                    'Sellers do not need to manually send the access link.',
                    'If the link does not work or you cannot access the product, contact Marketplace Admin first. Admin will contact the seller if necessary.',
                  ]}
                />
                <div className="mt-4">
                  <Callout icon="info">
                    Having trouble with a digital link? <Link to="/help-support#digital-products" className="font-semibold text-electric-blue underline">See how digital products work</Link> or contact Admin.
                  </Callout>
                </div>
              </SubBlock>
            </HelpSection>

            {/* 3. Seller Guide */}
            <HelpSection
              id="seller-guide"
              eyebrow="For sellers"
              heading="Seller Guide"
              icon="sell"
              highlight={highlightId === 'seller-guide'}
              intro="A unified guide for both seller types. Student Sellers and External Business Vendors share the same responsibilities, with a few differences in what can be listed."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <InfoCard icon="school" title="FUSTECHHub Student Sellers">
                  Can list physical products, digital products and ebooks, and online courses.
                </InfoCard>
                <InfoCard icon="verified_user" title="External Business Vendors">
                  Can list physical products only, and must receive Admin approval before selling.
                </InfoCard>
              </div>

              <SubBlock id="seller-listing-approval" heading="Listing products" icon="pending_actions">
                <BulletList
                  items={[
                    'All product submissions go to Admin for review.',
                    'Products must be approved before becoming publicly visible.',
                    'Provide accurate product name, description, price, quantity or availability, and product condition (New, Used, Secondhand).',
                    'For physical products, provide the delivery areas.',
                    'For digital products and online courses, provide the access link.',
                    'Admin may reject a listing that does not meet Marketplace requirements. You can edit rejected listings and resubmit them for review.',
                    'If you edit an already-approved listing — including changing the price — the edited listing must go through review again.',
                  ]}
                />
                <div className="mt-4">
                  <Callout icon="info" tone="warning">
                    Sellers must not demand surprise or unrelated charges beyond the agreed product price and
                    delivery charge. Compulsory unrelated purchases, registration fees, unexpected extra
                    charges and misleading payment requirements are not allowed.
                  </Callout>
                </div>
              </SubBlock>

              <SubBlock id="seller-responsibilities" heading="Seller responsibilities" icon="assignment_ind">
                <BulletList
                  items={[
                    'Keep listings accurate and up to date.',
                    'Respond to buyer inquiries.',
                    'Confirm product availability.',
                    'Provide the product or service described.',
                    'Receive payment directly from the buyer.',
                    'Mark an order Paid only after payment is received.',
                    'Arrange and complete agreed delivery or pickup.',
                    'Mark physical orders Delivered after handover.',
                    'Provide honest product information.',
                    'Fulfil agreements made with buyers.',
                  ]}
                />
              </SubBlock>

              <SubBlock id="seller-order-fulfilment" heading="Seller order workflow" icon="receipt_long">
                <StepList
                  steps={[
                    { title: 'A buyer creates an order.' },
                    { title: 'You receive an automatic email containing the order details.' },
                    { title: 'The order appears in the Marketplace order system.' },
                    { title: 'You communicate with the buyer to arrange payment and fulfilment.' },
                    { title: 'You mark the order Paid after receiving payment.' },
                    { title: 'For physical products, you arrange delivery or pickup.' },
                    { title: 'You mark the order Delivered after handover.' },
                    { title: 'The buyer confirms completion after actual receipt.' },
                    { title: 'For digital products, access is automatically revealed after you mark the order Paid.' },
                  ]}
                />
              </SubBlock>

              <SubBlock id="seller-payment-confirmation" heading="Payment confirmation" icon="payments">
                <BulletList
                  items={[
                    'Mark an order Paid only after payment is actually received.',
                    'Never mark an order Paid before payment has been received.',
                    'Communicate honestly with the buyer about payment and availability.',
                  ]}
                />
              </SubBlock>

              <SubBlock id="seller-problems" heading="Seller problems" icon="support_agent">
                <p className="text-sm leading-relaxed text-on-surface-variant">
                  If you cannot fulfil an order, inform the buyer and contact Marketplace Admin for
                  assistance. You can contact Admin for buyer disputes, listing problems, order issues or
                  other Marketplace concerns.
                </p>
                <p className="mt-3 text-sm">
                  <Link to="/help-support#complaints-and-support" className="font-semibold text-electric-blue underline">
                    Learn how to get support →
                  </Link>
                </p>
              </SubBlock>
            </HelpSection>

            {/* 4. Marketplace Rules & Safety */}
            <HelpSection
              id="marketplace-rules"
              eyebrow="Stay safe"
              heading="Marketplace Rules & Safety"
              icon="gavel"
              highlight={highlightId === 'marketplace-rules'}
              intro="A few clear rules keep the Marketplace safe and fair for everyone."
            >
              <SubBlock id="prohibited-products" heading="Prohibited products and practices" icon="block">
                <BulletList
                  items={[
                    'No illegal goods or prohibited products.',
                    'No goods or listings prohibited by the school.',
                    'No misleading product descriptions, fake listings or false claims.',
                    'No fraudulent activities or dishonest transaction practices.',
                    'No surprise or unrelated charges.',
                    'Sellers must keep their listings accurate.',
                    'Buyers and sellers should communicate honestly and respectfully.',
                    'Users should avoid sending money if a product is unavailable or if they suspect fraud.',
                  ]}
                />
              </SubBlock>

              <SubBlock id="reporting-a-seller" heading="Reporting and moderation" icon="flag">
                <BulletList
                  items={[
                    'Buyers can report a seller or listing using the available report feature, or contact Admin directly.',
                    'Reports should include verifiable evidence where possible.',
                    'Admin reviews reports and may disregard unsupported or false reports.',
                    'Admin may remove a listing, warn a seller, temporarily ban a seller, or take other appropriate moderation action.',
                    'Admin retains control over Marketplace moderation and order intervention.',
                  ]}
                />
                <div className="mt-4">
                  <Callout icon="info">
                    The Marketplace does not promise that every report will result in a ban or a refund. Reports
                    are reviewed and acted on where appropriate.
                  </Callout>
                </div>
                <p className="mt-3 text-sm">
                  Use the <strong>Report this product</strong> feature on any listing page, or{' '}
                  <Link to="/contact" className="font-semibold text-electric-blue underline">contact Admin</Link> directly.
                </p>
              </SubBlock>
            </HelpSection>

            {/* 5. Marketplace User Agreement */}
            <HelpSection
              id="user-agreement"
              eyebrow="Policy"
              heading="Marketplace User Agreement"
              icon="assignment"
              highlight={highlightId === 'user-agreement'}
              intro="By using FUSTECHHub Marketplace, you agree to the responsibilities below. This agreement reflects the actual way the Marketplace operates — it does not add guarantees the platform does not provide."
            >
              <p className="text-sm leading-relaxed text-on-surface-variant">
                FUSTECHHub Marketplace is an independent student marketplace. It facilitates discovery,
                ordering, communication and order tracking. It does not process payments or provide
                delivery. The responsibilities below apply to all users.
              </p>

              <SubBlock id="agreement-buyers" heading="Buyers" icon="shopping_cart">
                <BulletList
                  items={[
                    'Place orders honestly and provide accurate information.',
                    'Pay sellers directly, outside the Marketplace, and only after confirming availability.',
                    'Confirm receipt of a product only after actually receiving it.',
                    'Communicate with sellers through their verified WhatsApp contact.',
                    'Contact Admin for fraud, misleading listings, payment disputes or order problems.',
                    'Understand that the Marketplace does not guarantee refunds or the quality of every physical product.',
                  ]}
                />
              </SubBlock>

              <SubBlock id="agreement-sellers" heading="Student Sellers and Business Vendors" icon="sell">
                <BulletList
                  items={[
                    'List products honestly and accurately, and keep listings up to date.',
                    'Submit all listings for Admin review and do not publish before approval.',
                    'Receive payment directly from the buyer and mark orders Paid only after payment is received.',
                    'Arrange and complete delivery or pickup, and mark orders Delivered after handover.',
                    'For digital products, provide a working access link that is reviewed before publication.',
                    'Do not demand surprise or unrelated charges, compulsory purchases, registration fees or misleading payment requirements.',
                    'Fulfil agreements made directly with buyers.',
                  ]}
                />
              </SubBlock>

              <SubBlock id="agreement-general" heading="General responsibilities" icon="rule">
                <BulletList
                  items={[
                    'Users are responsible for agreements made directly with other users.',
                    'Prohibited listings, fraudulent activity and misleading claims are not allowed.',
                    'Users may report sellers or listings; Admin reviews reports and may take moderation action.',
                    'Admin may intervene in order-related issues where appropriate.',
                    'The Marketplace provides order tracking and admin support, but does not process payments, provide delivery, or guarantee refunds.',
                  ]}
                />
              </SubBlock>
            </HelpSection>

            {/* 6. Orders, Payments & Delivery */}
            <HelpSection
              id="orders-payments-delivery"
              eyebrow="Orders"
              heading="Orders, Payments & Delivery"
              icon="receipt_long"
              highlight={highlightId === 'orders-payments-delivery'}
              intro="It is important to understand what the Marketplace does and does not handle when it comes to orders, payments and delivery."
            >
              <DoesBox
                does={[
                  'Creates and tracks order records and order statuses.',
                  'Connects buyers and sellers through verified WhatsApp contact.',
                  'Lets sellers mark orders Paid and Delivered.',
                  'Provides admin support and may intervene in order-related issues.',
                ]}
                doesNot={[
                  'Collect, hold or process buyer payments.',
                  'Provide a delivery service.',
                  'Automatically guarantee refunds.',
                  'Guarantee the quality of every physical product.',
                ]}
              />
              <div className="mt-5">
                <BulletList
                  items={[
                    'Buyers pay sellers directly — the Marketplace never touches the money.',
                    'Buyers and sellers arrange delivery or pickup themselves.',
                    'The Marketplace helps track order statuses and may intervene when a problem occurs.',
                  ]}
                />
              </div>
              <div className="mt-4">
                <Callout icon="info" tone="warning">
                  The Marketplace is not a payment processor or a delivery company. Payment and delivery are
                  arranged directly between the buyer and the seller.
                </Callout>
              </div>
            </HelpSection>

            {/* 7. Digital Products & Courses */}
            <HelpSection
              id="digital-products"
              eyebrow="Digital"
              heading="Digital Products & Courses"
              icon="play_lesson"
              highlight={highlightId === 'digital-products'}
              intro="Digital products and online courses are available to eligible Student Sellers. Here is exactly how they work."
            >
              <StepList
                steps={[
                  { title: 'Sellers submit a digital listing', body: 'Sellers upload the access link during product submission.' },
                  { title: 'Admin reviews before publication', body: 'All digital listings and access links are reviewed by Admin before they go live.' },
                  { title: 'Buyer places an order', body: 'The buyer orders and pays the seller directly.' },
                  { title: 'Access is revealed automatically', body: 'After the seller marks the order Paid, the access link becomes available automatically in the buyer’s order section.' },
                  { title: 'Buyer gets the link by email', body: 'The buyer also receives a payment confirmation email containing the access link.' },
                  { title: 'Sellers do not send the link manually', body: 'The system reveals the link — sellers do not need to send it themselves.' },
                ]}
              />
              <div className="mt-5">
                <Callout icon="support_agent" tone="info">
                  If an access link is broken or access fails, <strong>contact Marketplace Admin first</strong>.
                  Admin will contact the seller if necessary.
                </Callout>
              </div>
            </HelpSection>

            {/* 8. Complaints, Disputes & Support */}
            <HelpSection
              id="complaints-and-support"
              eyebrow="Get help"
              heading="Complaints, Disputes & Support"
              icon="support_agent"
              highlight={highlightId === 'complaints-and-support'}
              intro="If something goes wrong, here is how to get help and what to expect."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <InfoCard icon="flag" title="Report a problem">
                  Use the report feature on a listing to report a seller or product, or contact Admin directly.
                  Include verifiable evidence where possible.
                </InfoCard>
                <InfoCard icon="contact_support" title="Contact support">
                  Reach the Marketplace team through the Contact page or by reporting an issue. Admin reviews
                  reports and order problems.
                </InfoCard>
              </div>

              <div className="mt-5">
                <h3 className="mb-3 font-headline text-[15px] font-semibold">What to expect</h3>
                <BulletList
                  items={[
                    'Admin reviews reports and order-related issues.',
                    'Admin may remove a listing, warn a seller, or take other moderation action.',
                    'Admin may intervene in order-related issues where appropriate.',
                    'The Marketplace does not guarantee that every report leads to a ban, and does not promise automatic refunds.',
                    'For payment or delivery disputes, contact Admin for assistance and, if relevant, the seller.',
                  ]}
                />
              </div>

              <div className="mt-5">
                <div className="flex flex-wrap gap-2">
                  <Link to="/contact" className="btn-primary">
                    <Icon name="contact_support" className="text-[18px]" />
                    Contact support
                  </Link>
                  <Link to="/faq" className="btn-secondary">
                    <Icon name="question_answer" className="text-[18px]" />
                    Read FAQ
                  </Link>
                  <Link to="/help-support#marketplace-rules" className="btn-secondary">
                    <Icon name="gavel" className="text-[18px]" />
                    View rules
                  </Link>
                </div>
              </div>
            </HelpSection>

            <p className="text-xs text-on-surface-variant">
              Need the legal terms? Read the{' '}
              <Link to="/terms" className="underline">Terms of Use</Link> or{' '}
              <Link to="/privacy" className="underline">Privacy Policy</Link>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

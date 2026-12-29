import { Link } from 'react-router-dom';
import { LegalLayout, LegalSection } from '../components/LegalLayout';

export default function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy" eyebrow="Legal" icon="lock" updated="December 2026">
      <LegalSection title="Overview">
        <p>
          This Privacy Policy explains what information FUSTECHHub Marketplace (“the Marketplace”) collects,
          why it collects it, and how it is used. The Marketplace is an independent student marketplace
          connected to FUSTECHHub. It does not process payments and does not provide delivery.
        </p>
        <p>
          This policy reflects the Marketplace’s actual data practices as implemented in the project. Where an
          operational detail cannot be confirmed from the codebase, it is noted below for review rather than
          assumed.
        </p>
      </LegalSection>

      <LegalSection num="1" title="Information we collect">
        <p>The Marketplace collects only the information needed to run accounts, listings, orders and support.</p>

        <p className="font-headline text-[15px] font-semibold text-on-surface">Accounts and sign-in</p>
        <ul className="list-inside list-disc space-y-1">
          <li>
            <strong>FUSTECHHub sign-in:</strong> for buyers and Student Sellers, the Marketplace uses your
            FUSTECHHub identity — your user identifier (<em>sub</em>), email and name. FUSTECHHub sign-in tokens
            are not stored; only the identity details are recorded on your account.
          </li>
          <li>
            <strong>Email and password:</strong> for vendors and admins, the Marketplace stores your email and a
            hashed (not plain-text) password.
          </li>
          <li>
            <strong>Email verification:</strong> a verification token is used to confirm an email address and
            when an email is changed.
          </li>
        </ul>

        <p className="mt-3 font-headline text-[15px] font-semibold text-on-surface">Sessions and security</p>
        <ul className="list-inside list-disc space-y-1">
          <li>
            <strong>Sessions:</strong> only a hash of the session token is stored server-side. The token itself
            is not stored in the database.
          </li>
          <li>
            <strong>Login attempts:</strong> failed sign-in counts are recorded per email or IP address to slow
            down guessing.
          </li>
        </ul>

        <p className="mt-3 font-headline text-[15px] font-semibold text-on-surface">Seller and listing information</p>
        <ul className="list-inside list-disc space-y-1">
          <li>Store name, business slug, WhatsApp number, location and owner name for sellers.</li>
          <li>Listing details: title, description, price, type, condition, stock, status and delivery areas.</li>
          <li>For digital products and courses, the private access link you provide (only visible to buyers after payment and never to the public).</li>
          <li>Uploaded product photos, stored with image type and size checked before saving.</li>
        </ul>

        <p className="mt-3 font-headline text-[15px] font-semibold text-on-surface">Order information</p>
        <ul className="list-inside list-disc space-y-1">
          <li>Order reference, the product and seller involved, and order status.</li>
          <li>The buyer’s phone number and account reference, used to look up orders.</li>
          <li>Pickup location and delivery/handover status, and the timestamps for payment and completion.</li>
        </ul>

        <p className="mt-3 font-headline text-[15px] font-semibold text-on-surface">Reports and support</p>
        <ul className="list-inside list-disc space-y-1">
          <li>Information you provide when reporting a listing or seller, including the reason and details.</li>
          <li>The identity of a reporter is not shown to the seller.</li>
        </ul>
      </LegalSection>

      <LegalSection num="2" title="How we use your information">
        <ul className="list-inside list-disc space-y-1">
          <li>To create and manage your account and sign-in.</li>
          <li>To review and approve listings before publication, and to run seller verification.</li>
          <li>To create, track and manage orders, and to reveal digital access links after an order is marked Paid.</li>
          <li>To send transactional emails (such as order details and payment confirmation with a digital access link) and admin alerts.</li>
          <li>To handle reports, disputes and support requests, and to moderate the Marketplace.</li>
        </ul>
      </LegalSection>

      <LegalSection num="3" title="Payments">
        <p>
          The Marketplace does not collect, hold or process payments, and it does not store payment card
          details or any payment data. Buyers pay sellers directly outside the Marketplace. No payment
          information is collected or stored by the Marketplace.
        </p>
      </LegalSection>

      <LegalSection num="4" title="Third-party services">
        <p>The Marketplace uses third-party services to operate. Information is shared with them only as needed to provide these services:</p>
        <ul className="list-inside list-disc space-y-1">
          <li><strong>FUSTECHHub / Supabase:</strong> to verify sign-in identity (auth).</li>
          <li><strong>Supabase Storage:</strong> to host uploaded product images.</li>
          <li><strong>Cloudinary:</strong> to process and serve product photos.</li>
          <li><strong>Resend:</strong> to send transactional and admin emails.</li>
          <li><strong>Turso:</strong> to host the Marketplace database.</li>
          <li><strong>Cloudflare:</strong> to host and serve the website and API.</li>
        </ul>
        <p>
          These providers process data on our behalf to deliver the service. The Marketplace does not sell
          personal information.
        </p>
      </LegalSection>

      <LegalSection num="5" title="Data retention">
        <p>
          Account, listing, order and report records are retained as needed to operate the Marketplace and
          provide support. Removed listings are kept for a limited period before clean-up.
        </p>
        <p>
          <em>For review:</em> the exact retention periods for each data category are not defined in the
          codebase. Specific retention durations should be confirmed and documented before relying on them.
        </p>
      </LegalSection>

      <LegalSection num="6" title="Your choices and rights">
        <ul className="list-inside list-disc space-y-1">
          <li>You may sign out of your account at any time, which ends your active session.</li>
          <li>You may edit your listings and resubmit them for review.</li>
          <li>You may report a listing or seller; reporters are not shown to the seller.</li>
        </ul>
        <p>
          <em>For review:</em> procedures for requesting access to, correction of, or deletion of your personal
          data are not currently implemented in the codebase. If you need to make such a request, contact the
          Marketplace team through the{' '}
          <Link to="/contact" className="font-semibold text-electric-blue underline">Contact page</Link>.
        </p>
      </LegalSection>

      <LegalSection num="7" title="Data security">
        <p>
          The Marketplace takes reasonable technical measures to protect your information, including storing
          passwords and session tokens only as hashes, checking uploaded images by type and size, and
          restricting private digital access links from public view.
        </p>
        <p>
          <em>For review:</em> no formal security certification or audit is claimed by this policy. Security
          measures should be reviewed and strengthened as the platform grows.
        </p>
      </LegalSection>

      <LegalSection num="8" title="Children and students">
        <p>
          The Marketplace is focused on FUSTECHHub students. It collects only the account, listing, order and
          support information described above, and does not knowingly collect information from people outside
          the intended student and seller community.
        </p>
      </LegalSection>

      <LegalSection num="9" title="Changes to this policy">
        <p>
          The Marketplace may update this Privacy Policy from time to time. Material changes will be reflected
          by updating the “Last updated” date at the top of this page.
        </p>
      </LegalSection>

      <LegalSection title="Related pages">
        <p>
          For how the Marketplace works in practice, see the{' '}
          <Link to="/help-support" className="font-semibold text-electric-blue underline">Help & Support</Link> guide.
          For the rules that govern use of the Marketplace, see the{' '}
          <Link to="/terms" className="font-semibold text-electric-blue underline">Terms of Use</Link>.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}

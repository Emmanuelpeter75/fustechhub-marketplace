import { Link } from 'react-router-dom';
import { LegalLayout, LegalSection } from '../components/LegalLayout';

export default function TermsPage() {
  return (
    <LegalLayout title="Terms of Use" eyebrow="Legal" icon="description" updated="December 2026">
      <LegalSection title="About these terms">
        <p>
          These Terms of Use govern your use of FUSTECHHub Marketplace (“the Marketplace”). The Marketplace
          is an independent student marketplace connected to FUSTECHHub. It facilitates discovery, ordering,
          communication and order tracking between buyers and sellers.
        </p>
        <p>
          By using the Marketplace, you agree to these terms. Please read them carefully. They reflect the
          actual way the Marketplace operates — the Marketplace does not process payments or provide delivery.
        </p>
      </LegalSection>

      <LegalSection num="1" title="The Marketplace is not a payment processor or delivery service">
        <p>
          FUSTECHHub Marketplace does not collect, hold or process payments, and it does not provide a
          delivery service. Buyers pay sellers directly, and buyers and sellers arrange delivery or pickup
          themselves. The Marketplace helps track order statuses and provides admin support when problems
          occur.
        </p>
        <p>
          The Marketplace does not guarantee refunds, and does not guarantee the quality of every physical
          product.
        </p>
      </LegalSection>

      <LegalSection num="2" title="Who can use the Marketplace">
        <p>
          FUSTECHHub students can buy on the Marketplace. FUSTECHHub Student Sellers and approved External
          Business Vendors can sell. External Business Vendors can list physical products only and must
          receive admin approval before selling.
        </p>
        <p>
          All listings must be reviewed and approved by the Marketplace Admin before becoming publicly
          visible.
        </p>
      </LegalSection>

      <LegalSection num="3" title="Accounts and sign-in">
        <p>
          Buyers and Student Sellers sign in with their FUSTECHHub account. Vendors and admins sign in with
          email and password. You are responsible for keeping your account and sign-in details secure and
          for activity that occurs under your account.
        </p>
        <p>
          Seller identity and WhatsApp contact details are verified. Not every physical product is
          individually verified.
        </p>
      </LegalSection>

      <LegalSection num="4" title="Buyer responsibilities">
        <p>
          As a buyer, you agree to place orders honestly, pay sellers directly after confirming availability,
          communicate through the seller’s verified WhatsApp contact, and confirm receipt of a product only
          after actually receiving it. You should not pay if a seller informs you that a product is
          unavailable.
        </p>
        <p>
          If you have paid and want to cancel, contact the Marketplace Admin for assistance. The Marketplace
          does not promise automatic refunds.
        </p>
      </LegalSection>

      <LegalSection num="5" title="Seller responsibilities">
        <p>
          As a seller, you agree to keep listings accurate and up to date, respond to buyer inquiries, confirm
          availability, provide the product or service described, receive payment directly from the buyer,
          and mark an order Paid only after payment is received. You are responsible for arranging and
          completing agreed delivery or pickup and marking physical orders Delivered after handover.
        </p>
        <p>
          Sellers must provide honest product information, including accurate name, description, price,
          quantity or availability, condition, delivery areas and — for digital products and courses — a
          working access link. Listings must go through admin review before publication. Editing an
          approved listing, including changing the price, requires review again.
        </p>
        <p>
          Sellers must not demand surprise or unrelated charges beyond the agreed product price and delivery
          charge. Compulsory unrelated purchases, registration fees, unexpected extra charges and misleading
          payment requirements are not allowed.
        </p>
      </LegalSection>

      <LegalSection num="6" title="Prohibited listings and activity">
        <p>
          You may not use the Marketplace to list or engage in:
        </p>
        <ul className="list-inside list-disc space-y-1">
          <li>Illegal goods or prohibited products, or goods prohibited by the school.</li>
          <li>Misleading product descriptions, fake listings or false claims.</li>
          <li>Fraudulent activities or dishonest transaction practices.</li>
          <li>Surprise or unrelated charges.</li>
        </ul>
      </LegalSection>

      <LegalSection num="7" title="Digital products and courses">
        <p>
          Digital products and online courses are available to eligible Student Sellers. All digital listings
          and their access links are reviewed by Admin before publication. After a buyer orders and the seller
          marks the order Paid, the access link is automatically revealed in the buyer’s order section, and the
          buyer receives a payment confirmation email containing the link. Sellers do not send the access
          link manually.
        </p>
      </LegalSection>

      <LegalSection num="8" title="Reporting and moderation">
        <p>
          Buyers can report a seller or listing using the report feature or by contacting Admin directly.
          Reports should include verifiable evidence where possible. Admin reviews reports and may disregard
          unsupported or false reports. Admin may remove a listing, warn a seller, temporarily ban a seller,
          or take other appropriate moderation action. Admin retains control over Marketplace moderation and
          order intervention.
        </p>
        <p>
          The Marketplace does not promise that every report will result in a ban or a refund.
        </p>
      </LegalSection>

      <LegalSection num="9" title="Marketplace limitations">
        <p>
          The Marketplace provides order tracking and admin support. It does not operate as a payment
          processor or delivery company, and it does not automatically guarantee refunds or product quality.
          Users are responsible for agreements made directly with other users.
        </p>
      </LegalSection>

      <LegalSection num="10" title="Changes to these terms">
        <p>
          The Marketplace may update these terms from time to time. Material changes will be reflected by
          updating the “Last updated” date at the top of this page. Continued use of the Marketplace after
          changes constitutes acceptance of the updated terms.
        </p>
      </LegalSection>

      <LegalSection title="Related pages">
        <p>
          For how the Marketplace works in practice, see the{' '}
          <Link to="/help-support" className="font-semibold text-electric-blue underline">Help & Support</Link> guide.
          For how we handle your information, see the{' '}
          <Link to="/privacy" className="font-semibold text-electric-blue underline">Privacy Policy</Link>.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}

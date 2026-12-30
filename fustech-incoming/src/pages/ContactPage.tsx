import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { InfoCard } from '../components/HelpParts';
import { apiGet } from '../lib/api';

interface SiteConfig {
  supportWhatsapp: string | null;
  supportEmail: string | null;
}

// Renders the WhatsApp and Email contact buttons. The support number and email come from
// /api/config; when unset, clearly identifiable placeholders are shown so the page still
// renders and the team knows where to provide real values.
function ContactButtons() {
  const [config, setConfig] = useState<SiteConfig>({ supportWhatsapp: null, supportEmail: null });

  useEffect(() => {
    apiGet<SiteConfig>('/api/config')
      .then(setConfig)
      .catch(() => {}); // Fall back to placeholders if the config endpoint is unavailable.
  }, []);

  // Clearly identifiable placeholder values, shown until the team provides real config.
  const whatsappNumber = config.supportWhatsapp || 'YOUR_SUPPORT_WHATSAPP_NUMBER';
  const whatsappHref = `https://wa.me/${whatsappNumber.replace(/[^0-9]/g, '')}`;
  const emailAddress = config.supportEmail || 'support@YOUR_MARKETPLACE_DOMAIN';
  const emailHref = `mailto:${emailAddress}?subject=${encodeURIComponent('FUSTECHHub Marketplace — Contact us')}`;
  const isPlaceholder = !config.supportWhatsapp || !config.supportEmail;

  return (
    <div className="card space-y-3 p-6">
      <h2 className="font-headline text-[18px] font-semibold">Contact us directly</h2>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary flex-1 justify-center px-6 py-3.5 text-[15px] sm:py-4"
        >
          <Icon name="chat" className="text-[20px]" />
          Message us on WhatsApp
        </a>
        <a
          href={emailHref}
          className="btn-secondary flex-1 justify-center px-6 py-3.5 text-[15px] sm:py-4"
        >
          <Icon name="email" className="text-[20px]" />
          Contact us by Email
        </a>
      </div>
      {isPlaceholder && (
        <p role="note" className="text-xs leading-relaxed text-on-surface-variant">
          Support contact details are not configured yet. Set <code className="rounded bg-surface-container px-1">SUPPORT_WHATSAPP</code> and <code className="rounded bg-surface-container px-1">SUPPORT_EMAIL</code> to activate real WhatsApp and email links.
        </p>
      )}
    </div>
  );
}

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-8">
        <p className="mb-1 font-label text-label-sm font-semibold uppercase tracking-wide text-electric-blue">
          Help & Support
        </p>
        <h1 className="font-headline text-[26px] font-semibold md:text-[30px]">Contact support</h1>
        <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
          The Marketplace does not process payments or provide delivery, so the fastest route depends on what
          you need help with. Choose the option that fits your situation below.
        </p>
      </header>

      <ContactButtons />

      <div className="grid gap-4 sm:grid-cols-2">
        <InfoCard icon="flag" title="Report a listing or seller">
          If you have a problem with a listing, a seller, or suspect fraud or misleading activity, use the
          report feature. Reports are reviewed by the Marketplace Admin.
        </InfoCard>
        <InfoCard icon="receipt_long" title="Order or payment issue">
          For order problems, payment disputes or a seller who is not responding after payment, contact the
          Marketplace Admin for assistance.
        </InfoCard>
        <InfoCard icon="play_lesson" title="Digital access issue">
          If a digital access link does not work, contact Marketplace Admin first. Admin will contact the
          seller if necessary.
        </InfoCard>
        <InfoCard icon="message" title="Talk to a seller">
          For delivery, pickup or availability arrangements, communicate directly with the seller through their
          verified Marketplace WhatsApp contact.
        </InfoCard>
      </div>

      <div className="mt-8 rounded-2xl border border-outline-variant bg-surface-lowest p-6">
        <h2 className="flex items-center gap-2 font-headline text-[18px] font-semibold">
          <Icon name="info" className="text-[22px] text-electric-blue" />
          Before you contact support
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
          Many questions are answered in the Help & Support guide and FAQ. Checking these first can save you
          time.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/help-support" className="btn-primary">
            <Icon name="support_agent" className="text-[18px]" />
            Help & Support
          </Link>
          <Link to="/faq" className="btn-secondary">
            <Icon name="question_answer" className="text-[18px]" />
            FAQ
          </Link>
          <Link to="/help-support#complaints-and-support" className="btn-secondary">
            <Icon name="gavel" className="text-[18px]" />
            Rules & safety
          </Link>
        </div>
      </div>

      <div className="mt-8">
        <h2 className="mb-3 font-headline text-[18px] font-semibold">What to include in your message</h2>
        <ul className="space-y-2 text-sm leading-relaxed text-on-surface-variant">
          <li className="flex gap-2"><Icon name="circle" className="mt-1 text-[10px] text-electric-blue" /><span>The order reference (e.g. <code className="rounded bg-surface-container px-1">FTH-2026-8419</code>) for order issues.</span></li>
          <li className="flex gap-2"><Icon name="circle" className="mt-1 text-[10px] text-electric-blue" /><span>The listing or seller you are reporting, and any verifiable evidence you have.</span></li>
          <li className="flex gap-2"><Icon name="circle" className="mt-1 text-[10px] text-electric-blue" /><span>A clear description of the problem and what you would like the team to do.</span></li>
        </ul>
      </div>

      <p className="mt-8 text-xs leading-relaxed text-on-surface-variant">
        FUSTECHHub Marketplace is an independent student marketplace. It facilitates discovery, ordering,
        communication and order tracking. It does not process payments and does not provide delivery. The
        Marketplace does not promise automatic refunds.
      </p>
    </div>
  );
}

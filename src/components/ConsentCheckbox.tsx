import { Link } from 'react-router-dom';

// Shared terms-consent row used by every account-creation surface.
// Links open in a new tab so the form state is preserved.
export function ConsentCheckbox({
  checked,
  onChange,
  error,
  context,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  error?: boolean;
  context: 'buyer' | 'vendor' | 'seller';
}) {
  const lead =
    context === 'buyer'
      ? 'By continuing you agree to the '
      : context === 'vendor'
        ? 'To create this account you agree to the '
        : 'To submit this application you agree to the ';

  return (
    <label className="flex items-start gap-2 text-sm text-on-surface-variant">
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 accent-electric-blue"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        {lead}
        <TermsLinks />
      </span>
      {error && <span className="block mt-1 text-[#93000A]">Please accept all terms to continue.</span>}
    </label>
  );
}

export function TermsLinks() {
  return (
    <>
      <Link to="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-electric-blue underline">Terms of Use</Link>
      , the <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-electric-blue underline">Privacy Policy</Link>
      and the <Link to="/help-support#marketplace-rules" target="_blank" rel="noopener noreferrer" className="font-semibold text-electric-blue underline">Marketplace Rules &amp; Safety</Link>.
    </>
  );
}

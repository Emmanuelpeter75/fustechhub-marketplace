import { useState } from 'react';
import { Icon } from '../components/Icon';
import { ConsentCheckbox } from '../components/ConsentCheckbox';
import { startOAuth } from '../lib/oauth';

// Buying needs a FUSTECH student account, so buyers sign in with FUSTECHHub only.
// New accounts created through this flow must accept the Terms, Privacy Policy and
// Marketplace Rules. Returning users are not re-prompted — the server only enforces
// consent when a new account is created.
export default function BuyerLoginPage() {
  const [busy, setBusy] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const [agreed, setAgreed] = useState(false);

  function onSignIn() {
    if (!agreed) {
      setConsentError(true);
      return;
    }
    setConsentError(false);
    // Stash consent so the OAuth callback page can forward it to the server.
    sessionStorage.setItem('fth_oauth_agreed', 'true');
    setBusy(true);
    startOAuth();
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <header className="text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-sky-tint">
          <Icon name="shopping_bag" className="text-[28px] text-navy-deep" />
        </span>
        <h1 className="mt-3 font-headline text-[26px] font-semibold md:text-[32px]">Sign in as a buyer</h1>
        <p className="mt-2 text-on-surface-variant">Sign in with your existing FUSTECHHub account. No new password needed.</p>
      </header>

      <button
        type="button"
        className="btn-primary w-full"
        disabled={busy}
        onClick={onSignIn}
      >
        {busy ? 'Signing in…' : 'Sign in with FUSTECHHub'}
      </button>

      <ConsentCheckbox checked={agreed} onChange={setAgreed} error={consentError} context="buyer" />

      <p className="text-center text-sm text-on-surface-variant">
        Buying is for FUSTECH students with a FUSTECHHub account. If you don't have one, you can't place orders yet.
      </p>
    </div>
  );
}

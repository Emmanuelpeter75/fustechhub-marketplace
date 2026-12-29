import { useState, type FormEvent } from 'react';
import { postJson } from '../lib/api';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const res = await postJson('/api/admin/login', { email, password });
    setBusy(false);
    if (!res.ok) return setError(res.data.error ?? 'Could not sign in.');
    window.location.href = '/admin';
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="text-center font-headline text-[26px] font-semibold md:text-[32px]">Admin sign-in</h1>
      <form onSubmit={onSubmit} className="card space-y-4 p-6">
        <label className="block text-sm font-semibold">Email<input type="email" className="field mt-1" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" /></label>
        <label className="block text-sm font-semibold">Password<input type="password" className="field mt-1" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></label>
        {error && <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{error}</p>}
        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
      </form>
    </div>
  );
}

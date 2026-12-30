import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';

export default function SellPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-2">
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Sell on FUSTECHHub</h1>
        <p className="text-on-surface-variant">Choose how you sell.</p>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="student-sell" className="card flex flex-col gap-4 p-6">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sky-tint"><Icon name="school" className="text-[26px] text-navy-deep" /></span>
          <h2 id="student-sell" className="font-headline text-[20px] font-semibold">I'm a FUSTECH student</h2>
          <p className="text-on-surface-variant">
            Sign in with your FUSTECHHub account. Then add your business name and WhatsApp number to start selling. You can sell physical products, digital products and courses.
          </p>
          <Link to="/student/register" className="btn-primary mt-auto">Sign in and start selling</Link>
        </section>

        <section aria-labelledby="vendor-sell" className="card flex flex-col gap-4 p-6">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sky-tint"><Icon name="storefront" className="text-[26px] text-navy-deep" /></span>
          <h2 id="vendor-sell" className="font-headline text-[20px] font-semibold">I'm a business vendor</h2>
          <p className="text-on-surface-variant">
            Our team meets you first. Then use the sign-up link we give you to create your vendor account. Business vendors sell physical products.
          </p>
          <div className="mt-auto flex flex-col gap-2">
            <Link to="/vendor/register" className="btn-primary">Create vendor account</Link>
            <Link to="/vendor" className="btn-secondary">Go to vendor dashboard</Link>
          </div>
        </section>
      </div>

      <p className="text-center text-sm text-on-surface-variant">
        Students: <Link to="/dashboard" className="font-semibold text-electric-blue">open your student dashboard</Link>
      </p>
    </div>
  );
}

import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';

// Entry point for the profile icon: choose buyer or seller.
export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md space-y-6">
      <header className="text-center">
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Sign in</h1>
        <p className="mt-2 text-on-surface-variant">How do you want to use FUSTECHHub?</p>
      </header>

      <Link to="/login/buyer" className="card flex items-center gap-4 p-5 transition-shadow hover:shadow-md">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sky-tint">
          <Icon name="shopping_bag" className="text-[26px] text-navy-deep" />
        </span>
        <span>
          <span className="block font-headline text-[18px] font-semibold">Sign in as a buyer</span>
          <span className="text-sm text-on-surface-variant">Shop with your FUSTECHHub account</span>
        </span>
      </Link>

      <Link to="/login/seller" className="card flex items-center gap-4 p-5 transition-shadow hover:shadow-md">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sky-tint">
          <Icon name="storefront" className="text-[26px] text-navy-deep" />
        </span>
        <span>
          <span className="block font-headline text-[18px] font-semibold">Sign in as a seller</span>
          <span className="text-sm text-on-surface-variant">Student seller or business vendor</span>
        </span>
      </Link>
    </div>
  );
}

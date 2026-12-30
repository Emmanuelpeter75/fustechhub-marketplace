import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Chrome';
import HomePage from './pages/HomePage';
import ShopPage from './pages/ShopPage';
import ListingPage from './pages/ListingPage';
import WishlistPage from './pages/WishlistPage';
import StoresPage from './pages/StoresPage';
import StorefrontPage from './pages/StorefrontPage';
import LoginPage from './pages/LoginPage';
import BuyerLoginPage from './pages/BuyerLoginPage';
import SellerLoginPage from './pages/SellerLoginPage';
import NotFoundPage from './pages/NotFoundPage';
import FeaturedPage from './pages/FeaturedPage';
import OrdersPage from './pages/OrdersPage';
import AdminPage from './pages/AdminPage';
import VendorRegisterPage from './pages/VendorRegisterPage';
import SellPage from './pages/SellPage';
import DashboardPage from './pages/DashboardPage';
import AccountPage from './pages/AccountPage';
import AdminLoginPage from './pages/AdminLoginPage';
import NewListingPage from './pages/NewListingPage';
import SellerOrderPage from './pages/SellerOrderPage';
import VerifyEmailPage from './pages/VerifyEmailPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import SellerProfilePage from './pages/SellerProfilePage';
import StudentRegisterPage from './pages/StudentRegisterPage';
import HelpSupportPage from './pages/HelpSupportPage';
import FaqPage from './pages/FaqPage';
import ContactPage from './pages/ContactPage';
import TermsPage from './pages/TermsPage';
import PrivacyPage from './pages/PrivacyPage';
import AuthCallbackPage from './pages/AuthCallbackPage';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/shop" element={<ShopPage />} />
        <Route path="/listing/:id" element={<ListingPage />} />
        <Route path="/wishlist" element={<WishlistPage />} />
        <Route path="/featured" element={<FeaturedPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/stores" element={<StoresPage />} />
        <Route path="/stores/:slug" element={<StorefrontPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/login/buyer" element={<BuyerLoginPage />} />
        <Route path="/login/seller" element={<SellerLoginPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/vendor/register" element={<VendorRegisterPage />} />
        <Route path="/sell" element={<SellPage />} />
        <Route path="/student/register" element={<StudentRegisterPage />} />
        <Route path="/sell/listing/new" element={<NewListingPage />} />
        <Route path="/sell/listing/edit/:id" element={<NewListingPage />} />
        <Route path="/seller-order" element={<SellerOrderPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/seller/profile" element={<SellerProfilePage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/vendor" element={<DashboardPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin/applications" element={<Navigate to="/admin?section=vendors" replace />} />
        <Route path="/help-support" element={<HelpSupportPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Layout>
  );
}

import React, {lazy,Suspense} from 'react';
import { Routes, Route } from 'react-router-dom';
import { MainLayout } from '../components/layout/MainLayout';
import { HomePage } from '../pages/HomePage';
const LoginPage = lazy(()=>import('../pages/LoginPage').then(m=>({default:m.LoginPage})));
const RegisterPage = lazy(()=>import('../pages/RegisterPage').then(m=>({default:m.RegisterPage})));
const OAuthCallbackPage = lazy(()=>import('../pages/OAuthCallbackPage').then(m=>({default:m.OAuthCallbackPage})));
const ShopPage = lazy(()=>import('../pages/ShopPage').then(m=>({default:m.ShopPage})));
const ProductDetailPage = lazy(()=>import('../pages/ProductDetailPage').then(m=>({default:m.ProductDetailPage})));
const BrandsPage = lazy(()=>import('../pages/BrandsPage').then(m=>({default:m.BrandsPage})));
const CartPage = lazy(()=>import('../pages/CartPage').then(m=>({default:m.CartPage})));
const CheckoutPage = lazy(()=>import('../pages/CheckoutPage').then(m=>({default:m.CheckoutPage})));
const OrdersPage = lazy(()=>import('../pages/OrdersPage').then(m=>({default:m.OrdersPage})));
const ProfilePage = lazy(()=>import('../pages/ProfilePage').then(m=>({default:m.ProfilePage})));
const NotFoundPage = lazy(()=>import('../pages/NotFoundPage').then(m=>({default:m.NotFoundPage})));
const UnauthorizedPage = lazy(()=>import('../pages/UnauthorizedPage').then(m=>({default:m.UnauthorizedPage})));
const AdminDashboardPage = lazy(()=>import('../pages/AdminDashboardPage').then(m=>({default:m.AdminDashboardPage})));
import { ProtectedRoute } from './ProtectedRoute';

const informationPages = {
  about: ['About MachoBeast','Explore our sports nutrition catalog and product information.'],
  science: ['Product quality','Check the manufacturer label, ingredients, batch and expiry. Independent certification is not implied.'],
  press: ['Press releases','No verified press release is published here yet.'],
  affiliate: ['Affiliate programme','Programme terms and enrollment are not yet published.'],
  fulfillment: ['Fulfilment','Shipping charges appear at checkout; dispatch and tracking details are provided when available.'],
  advertise: ['Advertising','Advertising enquiry details are not yet published.'],
  help: ['Help & customer service','Use your Orders page for tracking and eligible cancellations. Support contact details must be confirmed by MachoBeast before launch.'],
  recalls: ['Recalls and safety alerts','No verified recall information is available in this portal. Check manufacturer and official notices.'],
  protection: ['Purchase protection','Check your order status and confirmed return/refund terms before purchasing.'],
  conditions: ['Conditions of sale','Final terms, return policy and seller identity must be published by the operator before commercial launch.'],
  ads: ['Interest-based advertising','Advertising settings and privacy disclosures must be confirmed before rollout.']
};
function InformationPage({title,description}) {return <section className="max-w-3xl mx-auto p-6 my-8 bg-white rounded-lg"><h1 className="text-2xl font-bold mb-4">{title}</h1><p className="leading-relaxed">{description}</p></section>;}
export const AppRoutes = () => {
  return (
    <Suspense fallback={<p className="p-8 text-center" role="status">Loading MachoBeast…</p>}>
    <Routes>
      <Route path="/" element={<MainLayout />}>
        {/* Core Shopping Routes */}
        <Route index element={<HomePage />} />
        <Route path="shop" element={<ShopPage />} />
        <Route path="brands" element={<BrandsPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="product/:id" element={<ProductDetailPage />} />

        {/* Auth Routes */}
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="oauth-callback" element={<OAuthCallbackPage />} />
        <Route path="unauthorized" element={<UnauthorizedPage />} />

        {/* Admin Routes — requires login + admin role */}
        <Route element={<ProtectedRoute adminOnly />}>
          <Route path="admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="admin" element={<AdminDashboardPage />} />
        </Route>

        {Object.entries(informationPages).map(([path,[title,description]])=><Route key={path} path={path} element={<InformationPage title={title} description={description}/>}/>)}
        {/* 404 Route */}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
    </Suspense>
  );
};

export default AppRoutes;

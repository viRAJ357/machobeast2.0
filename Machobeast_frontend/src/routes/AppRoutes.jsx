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
const InformationPage = lazy(()=>import('../pages/InformationPage').then(m=>({default:m.InformationPage})));
import { ProtectedRoute } from './ProtectedRoute';

const INFORMATION_ROUTES = ['about','science','press','affiliate','fulfillment','advertise','help','recalls','protection','conditions','ads'];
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

        {INFORMATION_ROUTES.map((path)=><Route key={path} path={path} element={<InformationPage pageKey={path}/>}/>)}
        {/* 404 Route */}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
    </Suspense>
  );
};

export default AppRoutes;

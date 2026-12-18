import React, { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Navbar } from './Navbar';
import { CategoryNav } from './CategoryNav';
import { Footer } from './Footer';
import { MobileBottomNav } from './MobileBottomNav';
import { FloatingCartDropZone } from '../cart/FloatingCartDropZone';
import { fetchProductsThunk, fetchCategoriesThunk } from '../../redux/slices/productSlice';
import { fetchUserCart } from '../../redux/slices/cartSlice';
import { clearAuth, fetchMeThunk } from '../../redux/slices/authSlice';

export const MainLayout = () => {
  const dispatch = useDispatch();
  const location=useLocation();
  const products=useSelector(s=>s.products.items);
  useEffect(()=>{
    const path=location.pathname; const product=products.find(p=>path==='/product/'+p.id);
    const section=product?.name || ({'/shop':'Supplement Shop','/brands':'Brands','/cart':'Shopping Cart','/checkout':'Checkout','/orders':'Orders'}[path]) || (path==='/'?'Fitness Nutrition':path.split('/').filter(Boolean).join(' · '));
    document.title=section+' | MachoBeast';
    let meta=document.querySelector('meta[name="robots"]'); if(!meta){meta=document.createElement('meta');meta.name='robots';document.head.append(meta);}
    const site=import.meta.env.VITE_SITE_URL;
    const publicPaths=['/','/shop','/brands'];
    if(site){
      let canonical=document.querySelector('link[rel="canonical"]');
      if(publicPaths.includes(path)||product){
        if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.append(canonical);}
        canonical.href=new URL(path,site).href;
      }else canonical?.remove();
    }
    meta.content=/^\/(cart|checkout|orders|profile|admin|login|register|oauth-callback)/.test(path)?'noindex, nofollow':'index, follow';
  },[location.pathname,products]);
  const { isAuthenticated } = useSelector((state) => state.auth);

  useEffect(() => {
    const handleUnauthorized = () => {
      dispatch(clearAuth());
    };
    window.addEventListener('machobeast:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('machobeast:unauthorized', handleUnauthorized);
  }, [dispatch]);

  useEffect(() => {
    dispatch(fetchProductsThunk());
    dispatch(fetchCategoriesThunk());
    if (isAuthenticated) {
      dispatch(fetchMeThunk());
      dispatch(fetchUserCart());
    }
  }, [dispatch, isAuthenticated]);

  return (
    <div className="min-h-screen flex flex-col bg-[#eaeded] pb-14 md:pb-0">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[100] focus:bg-white focus:p-3">Skip to main content</a>
      <Navbar />
      <CategoryNav />
      <main id="main-content" tabIndex={-1} className="flex-1">
        <Outlet />
      </main>
      <FloatingCartDropZone />
      <Footer />
      <MobileBottomNav />
    </div>
  );
};

export default MainLayout;

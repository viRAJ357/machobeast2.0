import React, { useState, useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Truck,
  CheckCircle2,
  Lock,
  ChevronRight,
  ArrowRight,
  CreditCard,
  QrCode,
  Banknote,
  Building,
  AlertCircle,
  Package,
  ShoppingBag,
  Sparkles
} from 'lucide-react';
import { clearCart } from '../redux/slices/cartSlice';
import { placeOrder } from '../redux/slices/orderSlice';
import API from '../services/api';
import { calculateQuote } from '../utils/pricing.js';

let gatewayLoading;
function loadRazorpay(){
  if(window.Razorpay)return Promise.resolve();
  if(!gatewayLoading) gatewayLoading=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='https://checkout.razorpay.com/v1/checkout.js';script.async=true;
    const fail=()=>{clearTimeout(timer);script.remove();gatewayLoading=null;reject(new Error('Payment provider could not load. Please retry.'));};
    const timer=setTimeout(fail,12000);
    script.onload=()=>{if(!window.Razorpay){fail();return;}clearTimeout(timer);resolve();};
    script.onerror=fail;document.head.append(script);
  });
  return gatewayLoading;
}
export const CheckoutPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { items, appliedCoupon } = useSelector((state) => state.cart);
  const { user } = useSelector((state) => state.auth);

  // Address Form State (pre-filled with synced user delivery location)
  const [address, setAddress] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    pincode: user?.deliveryPincode || '',
    flat: '',
    area: '',
    city: user?.deliveryCity || '',
    state: '',
    landmark: '',
    type: 'Home'
  });

  const [deliverySpeed, setDeliverySpeed] = useState('express'); // 'express' (free) or 'priority' (₹49)
  const [paymentMethod, setPaymentMethod] = useState('upi'); // 'upi', 'cod', 'card', 'netbanking'
  const [upiId, setUpiId] = useState('');
  

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderConfirmed, setOrderConfirmed] = useState(null);

  const localQuote = calculateQuote(items, appliedCoupon?.code, deliverySpeed);
  const [quote,setQuote] = useState(null);
  const [quoteError,setQuoteError] = useState('');
  const [quoteLoading,setQuoteLoading] = useState(true);
  const submitLock = useRef(false);
  const requestItems = items.map(i=>({id:i.id,variant:i.variant,quantity:i.quantity}));
  const fingerprint = JSON.stringify({items:requestItems,couponCode:appliedCoupon?.code||'',deliverySpeed});
  useEffect(()=>{
    let current=true;
    setQuoteLoading(true); setQuoteError(''); setQuote(null);
    if(!items.length){setQuoteLoading(false);return;}
    API.post('/orders/quote',JSON.parse(fingerprint)).then(r=>{if(current){setQuote({...r.data,fingerprint});setQuoteLoading(false);}}).catch(e=>{if(current){setQuoteError(e.message);setQuoteLoading(false);}});
    return ()=>{current=false;};
  },[fingerprint]);
  const displayedQuote = quote?.fingerprint===fingerprint ? quote : localQuote;
  const {itemsPrice:totalAmount, shippingPrice:deliveryCharge, discountPrice:discountAmount,totalAmount:finalPayable}=displayedQuote;
  const handleInputChange = (e) => {
    setAddress({ ...address, [e.target.name]: e.target.value });
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (submitLock.current || quoteLoading || quoteError || quote?.fingerprint!==fingerprint) return;
    submitLock.current=true;
    setIsSubmitting(true);

    const shippingPayload = {
      fullName: address.fullName,
      phone: address.phone,
      address: `${address.flat}, ${address.area}${address.landmark ? ', ' + address.landmark : ''}`,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
    };

    const itemsPayload = items.map((item) => ({
      _id: item.id && /^[0-9a-fA-F]{24}$/.test(String(item.id)) ? item.id : undefined,
      id: item.id,
      productId: item.id,
      name: item.name,
      variant: item.variant,
      price: item.price,
      quantity: item.quantity,
      image: item.image,
    }));

    const checkoutPayload={items:itemsPayload,shippingAddress:shippingPayload,totalAmount:finalPayable,couponCode:appliedCoupon?.code||'',deliverySpeed,guestEmail:user?.email};
    if(paymentMethod!=='cod'){try{await loadRazorpay();}catch(err){alert(err.message);submitLock.current=false;setIsSubmitting(false);return;}}
    const storageKey='machobeast_checkout_attempt_v1';
    try {
      const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify({fingerprint,shippingPayload,finalPayable,actor:user?._id||user?.email||'guest',mode:paymentMethod==='cod'?'cod':'online'})));
      const attemptHash=Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
      let attempt=JSON.parse(sessionStorage.getItem(storageKey)||'null');
      if(attempt && attempt.hash!==attemptHash) throw new Error('An earlier checkout may still be pending. Restore its original cart, address and payment option to check or retry it before changing order details. Contact support if unsure.');
      if(!attempt){attempt={hash:attemptHash,key:crypto.randomUUID()};sessionStorage.setItem(storageKey,JSON.stringify(attempt));}
      checkoutPayload.checkoutKey=attempt.key;
    } catch(err) {alert(err.message||'Unable to save checkout attempt');submitLock.current=false;setIsSubmitting(false);return;}
    const clearAttempt=()=>sessionStorage.removeItem(storageKey);

    // Flow 1: Cash on Delivery
    if (paymentMethod === 'cod') {
      try {
        const response = await API.post('/orders/cod', {
          ...checkoutPayload
        });

        const createdOrder = response.data || response;
        clearAttempt();
        dispatch(placeOrder(createdOrder));
        dispatch(clearCart());
        submitLock.current=false; setIsSubmitting(false);
        setOrderConfirmed({
          orderId: createdOrder.orderId,
          paymentMethod: 'Cash on Delivery',
          estimatedDate: 'To be confirmed after dispatch'
        });
      } catch (err) {
        if([400,401,403].includes(err.status)) clearAttempt();
        alert('Failed to place COD order: ' + (err.message || 'Server error'));
        submitLock.current=false; setIsSubmitting(false);
      }
      return;
    }

    // Flow 2: Live Razorpay Gateway (UPI, Cards, Netbanking)
    try {
      // 1. Create order on backend
      const orderRes = await API.post('/orders/razorpay-order', {
        ...checkoutPayload
      });

      const orderData = orderRes.data || orderRes;
      if(orderData.confirmedOrder) {
        clearAttempt(); dispatch(placeOrder(orderData.confirmedOrder)); dispatch(clearCart());
        submitLock.current=false;setIsSubmitting(false);
        setOrderConfirmed({orderId:orderData.confirmedOrder.orderId,paymentMethod:'Razorpay Online',estimatedDate:'To be confirmed after dispatch'});
        return;
      }
      const { order, keyId } = orderData;

      if (!order || !keyId) {
        throw new Error('Could not initialize Razorpay transaction');
      }

      // 2. Open Razorpay Checkout Modal
      const options = {
        key: keyId,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: 'MachoBeast Nutrition',
        description: 'MachoBeast Supplement Order',
        image: 'https://images.unsplash.com/photo-1579722821273-0f6c7d44362f?w=120',
        order_id: order.id,
        handler: async function (razorpayResponse) {
          try {
            // 3. Verify payment signature on backend
            const verifyRes = await API.post('/orders/verify-payment', {
              razorpayOrderId: razorpayResponse.razorpay_order_id,
              razorpayPaymentId: razorpayResponse.razorpay_payment_id,
              razorpaySignature: razorpayResponse.razorpay_signature,
              checkoutKey: checkoutPayload.checkoutKey
            });

            const confirmedOrder = verifyRes.data || verifyRes;
            clearAttempt();
            dispatch(placeOrder(confirmedOrder));
            dispatch(clearCart());
            submitLock.current=false; setIsSubmitting(false);
            setOrderConfirmed({
              orderId: confirmedOrder.orderId,
              paymentId: razorpayResponse.razorpay_payment_id,
              paymentMethod: paymentMethod === 'upi' ? 'Razorpay Instant UPI' : 'Razorpay Online (Card/Netbanking)',
              estimatedDate: 'To be confirmed after dispatch'
            });
          } catch (verifyErr) {
            alert('Payment verification failed: ' + verifyErr.message);
            submitLock.current=false; setIsSubmitting(false);
          }
        },
        prefill: {
          name: address.fullName || user?.name || 'MachoBeast Athlete',
          email: user?.email || '',
          contact: address.phone,
          method: paymentMethod === 'upi' ? 'upi' : paymentMethod === 'card' ? 'card' : undefined,
          ...(paymentMethod === 'upi' && upiId && upiId.trim() ? { vpa: upiId.trim() } : {})
        },
        config: {
          display: {
            blocks: {
              upi: {
                name: 'Pay via UPI (Google Pay, PhonePe, Paytm, QR)',
                instruments: [
                  {
                    method: 'upi',
                    flows: ['qr', 'collect', 'intent']
                  }
                ]
              },
              other: {
                name: 'Other Payment Methods',
                instruments: [
                  {
                    method: 'card'
                  },
                  {
                    method: 'netbanking'
                  },
                  {
                    method: 'wallet'
                  }
                ]
              }
            },
            sequence: paymentMethod === 'upi' ? ['block.upi', 'block.other'] : ['block.other', 'block.upi'],
            preferences: {
              show_default_blocks: true
            }
          }
        },
        theme: {
          color: '#f59e0b' // MachoBeast amber brand color
        },
        modal: {
          ondismiss: function () {
            submitLock.current=false; setIsSubmitting(false);
          }
        }
      };

      if (!window.Razorpay) {
        alert('Razorpay SDK failed to load. Please check your internet connection and retry.');
        submitLock.current=false; setIsSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response) {
        alert('Payment failed: ' + (response.error?.description || 'Transaction declined'));
        submitLock.current=false; setIsSubmitting(false);
      });
      rzp.open();
    } catch (err) {
      if([400,401,403].includes(err.status) || err.message==='Online payments are temporarily unavailable') clearAttempt();
      alert('Error initiating Razorpay checkout: ' + err.message);
      submitLock.current=false; setIsSubmitting(false);
    }
  };

  // If cart is empty and no confirmation yet
  if (items.length === 0 && !orderConfirmed) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4 py-16">
        <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mb-4">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h2 className="font-display font-black text-2xl text-slate-900 mb-2">No Items in Checkout</h2>
        <p className="text-sm text-gray-500 mb-6">Your shopping cart is empty. Please add items to proceed with checkout.</p>
        <Link to="/shop" className="bg-black hover:bg-slate-900 text-amber-400 font-bold px-6 py-3 rounded-lg shadow-md flex items-center gap-2 text-sm uppercase">
          Explore Products <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  // ORDER SUCCESS MODAL / SCREEN
  if (orderConfirmed) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-slate-50">
        <div className="max-w-xl w-full bg-white rounded-3xl border border-gray-200 shadow-xl p-8 sm:p-12 text-center animate-in fade-in zoom-in-95 duration-200">
          <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-6 shadow-inner">
            <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />
          </div>
          <span className="inline-block bg-emerald-100 text-emerald-800 text-xs font-extrabold px-3 py-1 rounded-full uppercase tracking-wider mb-3">
            Order Placed Successfully!
          </span>
          <h1 className="font-display font-black text-3xl text-slate-950 mb-2">
            Thank You for Your Order!
          </h1>
          <p className="text-sm text-gray-500 mb-6">
            We have received your order and our warehouse is packing your authentic supplements.
          </p>

          <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-5 mb-8 text-left space-y-2">
            <div className="flex justify-between items-center text-sm">
              <span className="text-gray-600 font-medium">Order Number:</span>
              <span className="font-mono font-bold text-slate-900">{orderConfirmed.orderId}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-gray-600 font-medium">Payment Mode:</span>
              <span className="font-bold text-slate-900">{orderConfirmed.paymentMethod || 'Online'}</span>
            </div>
            {orderConfirmed.paymentId && (
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-600 font-medium">Razorpay Txn ID:</span>
                <span className="font-mono text-xs font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">{orderConfirmed.paymentId}</span>
              </div>
            )}
            <div className="flex justify-between items-center text-sm">
              <span className="text-gray-600 font-medium">Estimated Delivery:</span>
              <span className="font-bold text-emerald-700">{orderConfirmed.estimatedDate}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-gray-600 font-medium">Delivery Address:</span>
              <span className="font-semibold text-slate-800 truncate max-w-[240px]">{address.flat}, {address.city}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to="/orders"
              className="bg-black hover:bg-slate-900 text-amber-400 font-bold px-6 py-3.5 rounded-xl shadow-md flex items-center justify-center gap-2 text-sm uppercase tracking-wider transition-all"
            >
              <Package className="w-4 h-4" /> Track in My Orders
            </Link>
            <Link
              to="/shop"
              className="bg-white hover:bg-gray-100 text-slate-800 border border-gray-300 font-bold px-6 py-3.5 rounded-xl flex items-center justify-center gap-2 text-sm transition-all"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24">
      {/* Header Bar */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <nav className="flex items-center gap-2 text-xs font-semibold text-gray-500">
            <Link to="/" className="hover:text-amber-600">Home</Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
            <Link to="/cart" className="hover:text-amber-600">Cart</Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
            <span className="text-slate-900 font-bold">Secure Checkout</span>
          </nav>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-950 tracking-tight">
              MachoBeast <span className="text-amber-600">Checkout</span>
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Complete your order with 100% Genuine Direct Brand Guarantee
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            256-Bit SSL Encrypted
          </div>
        </div>

        <form onSubmit={handlePlaceOrder}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* LEFT COLUMN: Shipping & Payment Steps (8 cols) */}
            <div className="lg:col-span-8 space-y-6">
              
              {/* Step 1: Delivery Address */}
              <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-amber-500 text-black font-extrabold text-sm flex items-center justify-center">
                      1
                    </span>
                    <h2 className="font-bold text-lg text-slate-900">Delivery Address</h2>
                  </div>
                  <span className="text-xs text-amber-600 font-bold uppercase tracking-wider">Fast Dispatch</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">Full Name *</label>
                    <input
                      type="text"
                      name="fullName"
                      required
                      value={address.fullName}
                      onChange={handleInputChange}
                      className="w-full bg-gray-50 border border-gray-300 text-sm text-gray-900 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">Mobile Phone *</label>
                    <input
                      type="tel"
                      name="phone"
                      required
                      value={address.phone}
                      onChange={handleInputChange}
                      className="w-full bg-gray-50 border border-gray-300 text-sm text-gray-900 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-gray-700 mb-1">Flat, House no., Building, Apartment *</label>
                    <input
                      type="text"
                      name="flat"
                      required
                      value={address.flat}
                      onChange={handleInputChange}
                      className="w-full bg-gray-50 border border-gray-300 text-sm text-gray-900 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">Area, Street, Sector, Village *</label>
                    <input
                      type="text"
                      name="area"
                      required
                      value={address.area}
                      onChange={handleInputChange}
                      className="w-full bg-gray-50 border border-gray-300 text-sm text-gray-900 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">Landmark (Optional)</label>
                    <input
                      type="text"
                      name="landmark"
                      value={address.landmark}
                      onChange={handleInputChange}
                      className="w-full bg-gray-50 border border-gray-300 text-sm text-gray-900 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">PIN Code *</label>
                    <input
                      type="text"
                      name="pincode"
                      required
                      value={address.pincode}
                      onChange={handleInputChange}
                      className="w-full bg-gray-50 border border-gray-300 text-sm text-gray-900 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">City / District *</label>
                    <input
                      type="text"
                      name="city"
                      required
                      value={address.city}
                      onChange={handleInputChange}
                      className="w-full bg-gray-50 border border-gray-300 text-sm text-gray-900 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-gray-700 mb-1">State *</label>
                    <input
                      type="text"
                      name="state"
                      required
                      value={address.state}
                      onChange={handleInputChange}
                      className="w-full bg-gray-50 border border-gray-300 text-sm text-gray-900 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Step 2: Delivery Speed */}
              <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-4 pb-3 border-b border-gray-100">
                  <span className="w-7 h-7 rounded-full bg-amber-500 text-black font-extrabold text-sm flex items-center justify-center">
                    2
                  </span>
                  <h2 className="font-bold text-lg text-slate-900">Delivery Speed</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label
                    onClick={() => setDeliverySpeed('express')}
                    className={`p-4 rounded-xl border-2 flex items-center gap-3 cursor-pointer transition-all ${
                      deliverySpeed === 'express'
                        ? 'border-amber-500 bg-amber-50/50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="deliverySpeed"
                      checked={deliverySpeed === 'express'}
                      onChange={() => setDeliverySpeed('express')}
                      className="text-amber-500 focus:ring-amber-400"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-slate-900">Standard Delivery</span>
                        <span className="text-xs font-extrabold text-emerald-700 uppercase">{calculateQuote(items, appliedCoupon?.code).shippingPrice ? `₹${calculateQuote(items, appliedCoupon?.code).shippingPrice}` : 'FREE'}</span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">Delivery timing subject to PIN serviceability</p>
                    </div>
                  </label>

                  <label
                    onClick={() => setDeliverySpeed('priority')}
                    className={`p-4 rounded-xl border-2 flex items-center gap-3 cursor-pointer transition-all ${
                      deliverySpeed === 'priority'
                        ? 'border-amber-500 bg-amber-50/50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="deliverySpeed"
                      checked={deliverySpeed === 'priority'}
                      onChange={() => setDeliverySpeed('priority')}
                      className="text-amber-500 focus:ring-amber-400"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                          Beast Priority Air
                        </span>
                        <span className="text-xs font-extrabold text-slate-900">₹49</span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">Priority handling; timing subject to serviceability</p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Step 3: Payment Options */}
              <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-4 pb-3 border-b border-gray-100">
                  <span className="w-7 h-7 rounded-full bg-amber-500 text-black font-extrabold text-sm flex items-center justify-center">
                    3
                  </span>
                  <h2 className="font-bold text-lg text-slate-900">Payment Method</h2>
                </div>

                <div className="space-y-3">
                  {/* UPI Option */}
                  <div
                    onClick={() => setPaymentMethod('upi')}
                    className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      paymentMethod === 'upi' ? 'border-amber-500 bg-amber-50/30' : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="payment"
                          checked={paymentMethod === 'upi'}
                          onChange={() => setPaymentMethod('upi')}
                          className="text-amber-500 focus:ring-amber-400"
                        />
                        <div className="w-9 h-9 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center">
                          <QrCode className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="font-bold text-sm text-slate-900">Instant UPI (GPay, PhonePe, Paytm, QR)</span>
                          <p className="text-xs text-gray-500">Secure hosted payment verification</p>
                        </div>
                      </div>
                      <span className="bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2 py-0.5 rounded uppercase">Fastest</span>
                    </div>

                    {paymentMethod === 'upi' && (
                      <div className="mt-4 pt-4 border-t border-amber-200/60 pl-8 flex flex-col sm:flex-row gap-3 items-center">
                        <input
                          type="text"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="yourname@okhdfcbank"
                          className="w-full sm:w-64 bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 focus:outline-none"
                        />
                        <span className="text-xs text-emerald-700 font-semibold">Optional UPI address; verified by payment provider</span>
                      </div>
                    )}
                  </div>

                  {/* Cash on Delivery Option */}
                  <div
                    onClick={() => setPaymentMethod('cod')}
                    className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      paymentMethod === 'cod' ? 'border-amber-500 bg-amber-50/30' : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="payment"
                        checked={paymentMethod === 'cod'}
                        onChange={() => setPaymentMethod('cod')}
                        className="text-amber-500 focus:ring-amber-400"
                      />
                      <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center">
                        <Banknote className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="font-bold text-sm text-slate-900">Cash on Delivery (COD)</span>
                        <p className="text-xs text-gray-500">Pay cash or UPI to delivery agent at your doorstep</p>
                      </div>
                    </div>
                  </div>

                  {/* Credit / Debit Card Option */}
                  <div
                    onClick={() => setPaymentMethod('card')}
                    className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      paymentMethod === 'card' ? 'border-amber-500 bg-amber-50/30' : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="payment"
                        checked={paymentMethod === 'card'}
                        onChange={() => setPaymentMethod('card')}
                        className="text-amber-500 focus:ring-amber-400"
                      />
                      <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                        <CreditCard className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="font-bold text-sm text-slate-900">Credit / Debit Cards (Visa, Mastercard, RuPay)</span>
                        <p className="text-xs text-gray-500">All major Indian banks supported with OTP</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

            </div>

            {/* RIGHT COLUMN: Order Summary & Place Order (4 cols) */}
            <div className="lg:col-span-4">
              <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm sticky top-28 space-y-5">
                <h3 className="font-display font-bold text-lg text-slate-900 pb-3 border-b border-gray-100">
                  Order Summary ({items.length} {items.length === 1 ? 'item' : 'items'})
                </h3>

                {/* Items Preview */}
                <div className="max-h-60 overflow-y-auto space-y-3 pr-1 divide-y divide-gray-100">
                  {items.map((item, idx) => (
                    <div key={idx} className="flex gap-3 pt-2 first:pt-0">
                      <img src={item.image} alt={item.name} className="w-14 h-14 object-contain rounded-lg border border-gray-100 p-1" />
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-semibold text-gray-900 truncate">{item.name}</h4>
                        <p className="text-[11px] text-gray-500 truncate">{item.variant}</p>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-xs font-bold text-slate-900">Qty: {item.quantity}</span>
                          <span className="text-xs font-extrabold text-slate-900">₹{(item.price * item.quantity).toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Cost Breakdown */}
                <div className="border-t border-gray-200 pt-4 space-y-2.5 text-xs text-gray-600">
                  <div className="flex justify-between">
                    <span>Items Subtotal:</span>
                    <span className="font-semibold text-gray-900">₹{totalAmount.toLocaleString('en-IN')}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Beast Coupon Savings:</span>
                      <span className="font-bold">-₹{discountAmount}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Delivery Charge:</span>
                    <span className="font-semibold text-emerald-700">
                      {deliveryCharge === 0 ? 'FREE' : `₹${deliveryCharge}`}
                    </span>
                  </div>
                  <div className="flex justify-between text-gray-500">
                    <span>Tax:</span>
                    <span>Included in listed prices</span>
                  </div>

                  <div className="border-t border-gray-200 pt-3 flex justify-between items-baseline">
                    <span className="font-display font-bold text-base text-slate-900">Total Payable:</span>
                    <span className="font-display font-black text-2xl text-slate-950">
                      ₹{finalPayable.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {/* Place Order Button */}
                {quoteLoading && <p role="status">Refreshing quote…</p>}
                {quoteError && <p role="alert">{quoteError}. Return to cart and refresh.</p>}
                {quote && quote.totalAmount!==localQuote.totalAmount && <p role="status">The catalog price changed. Review the updated total above before continuing.</p>}
                <button
                  type="submit"
                  disabled={isSubmitting || quoteLoading || !!quoteError || quote?.fingerprint!==fingerprint}
                  className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black py-4 rounded-xl shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 text-sm uppercase tracking-wider disabled:opacity-60 cursor-pointer active:scale-98"
                >
                  {isSubmitting ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
                      <span>Processing Order...</span>
                    </div>
                  ) : (
                    <>
                      <span>Place Your Order</span>
                      <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                    </>
                  )}
                </button>

                {/* Trust Badges */}
                <div className="pt-3 border-t border-gray-100 flex items-center justify-around text-center text-[10px] text-gray-500">
                  <div className="flex flex-col items-center gap-1">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>100% Authentic</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <Truck className="w-4 h-4 text-amber-600" />
                    <span>Fast Express</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <Lock className="w-4 h-4 text-blue-600" />
                    <span>Safe Payment</span>
                  </div>
                </div>

              </div>
            </div>

          </div>
        </form>
      </div>
    </div>
  );
};

export default CheckoutPage;

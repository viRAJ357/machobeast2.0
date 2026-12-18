import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import {
  Package,
  Truck,
  CheckCircle2,
  Clock,
  ArrowRight,
  RotateCcw,
  Download,
  AlertCircle,
  ChevronRight,
  Search,
  RefreshCw,
  LogIn,
  MapPin,
  X
} from 'lucide-react';
import {
  cancelOrderThunk,
  fetchMyOrdersThunk,
  trackOrderThunk,
  clearTrackedOrder
} from '../redux/slices/orderSlice';
import { addToCart } from '../redux/slices/cartSlice';

const STATUS_BADGE = {
  Confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Processing: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Shipped: 'bg-amber-100 text-amber-800 border-amber-300',
  Delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Cancelled: 'bg-red-50 text-red-700 border-red-200'
};

export const OrdersPage = () => {
  const dispatch = useDispatch();
  const {
    orders,
    loading,
    error,
    trackedOrder,
    trackingLoading,
    trackingError
  } = useSelector((state) => state.order);
  const { isAuthenticated } = useSelector((state) => state.auth || {});

  const [activeTab, setActiveTab] = useState('all'); // 'all', 'transit', 'delivered'
  const [reorderedId, setReorderedId] = useState(null);
  const [trackQuery, setTrackQuery] = useState('');
  const [cancellingId, setCancellingId] = useState(null);
  const [actionToast, setActionToast] = useState(null);

  React.useEffect(() => {
    if (isAuthenticated) {
      dispatch(fetchMyOrdersThunk());
    }
  }, [dispatch, isAuthenticated]);

  const showToast = (msg, type = 'success') => {
    setActionToast({ msg, type });
    setTimeout(() => setActionToast(null), 3500);
  };

  const handleTrackSubmit = (e) => {
    e.preventDefault();
    if (!trackQuery.trim()) return;
    dispatch(trackOrderThunk(trackQuery));
  };

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm(`Cancel order #${orderId}?`)) return;
    setCancellingId(orderId);
    try {
      await dispatch(cancelOrderThunk(orderId)).unwrap();
      showToast(`Order #${orderId} cancelled successfully.`);
    } catch (err) {
      showToast(err || 'Could not cancel order', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const filteredOrders = orders.filter((order) => {
    if (activeTab === 'transit') {
      return ['Confirmed', 'Pending', 'Processing', 'Shipped'].includes(order.status);
    }
    if (activeTab === 'delivered') return order.status === 'Delivered';
    return true;
  });

  const handleBuyAgain = (item) => {
    dispatch(
      addToCart({
        id: item.id,
        name: item.name,
        variant: item.variant,
        price: item.price,
        mrp: Math.round(item.price * 1.3),
        image: item.image,
        isVeg: true
      })
    );
    setReorderedId(item.id);
    setTimeout(() => setReorderedId(null), 2000);
  };

  const renderOrderCard = (order, isTrackedHighlight = false) => {
    const isCancelled = order.status === 'Cancelled';
    const canCancel = ['Confirmed', 'Pending', 'Processing'].includes(order.status);
    const badgeClass = STATUS_BADGE[order.status] || 'bg-gray-100 text-gray-700 border-gray-200';
    const progressPct = isCancelled ? 0 : Math.min(100, Math.round((order.trackingStep / 3) * 100));

    return (
      <div
        key={`${isTrackedHighlight ? 'tracked-' : ''}${order.orderId}`}
        className={`bg-white rounded-2xl border overflow-hidden shadow-sm hover:shadow-md transition-shadow ${
          isTrackedHighlight ? 'border-amber-400 ring-2 ring-amber-200/70' : 'border-gray-200'
        }`}
      >
        {/* Order Card Header */}
        <div className="bg-gray-50 border-b border-gray-200 px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-5 sm:gap-6 text-gray-600">
            <div>
              <span className="block text-[10px] uppercase font-bold text-gray-400">Order Placed</span>
              <span className="font-semibold text-slate-900">{order.date}</span>
            </div>
            <div>
              <span className="block text-[10px] uppercase font-bold text-gray-400">Total</span>
              <span className="font-extrabold text-slate-900">₹{Number(order.totalAmount || 0).toLocaleString('en-IN')}</span>
            </div>
            {order.shippingAddress?.fullName && (
              <div>
                <span className="block text-[10px] uppercase font-bold text-gray-400">Ship To</span>
                <span className="font-semibold text-slate-900">
                  {order.shippingAddress.fullName}
                  {order.shippingAddress?.city ? `, ${order.shippingAddress.city}` : ''}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeClass}`}>
              {order.status}
            </span>
            <span className="font-mono font-bold text-slate-800">#{order.orderId}</span>
            {isTrackedHighlight ? (
              <button
                type="button"
                onClick={() => dispatch(clearTrackedOrder())}
                className="text-gray-400 hover:text-gray-700 p-1 rounded cursor-pointer"
                title="Close tracking result"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => alert(`Invoice downloaded for order #${order.orderId}`)}
                className="text-amber-600 hover:text-amber-700 font-bold flex items-center gap-1 hover:underline cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Invoice
              </button>
            )}
          </div>
        </div>

        {/* Order Body & Status */}
        <div className="p-5 sm:p-6">
          {/* Status Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-6 border-b border-gray-100 gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isCancelled
                      ? 'bg-red-500'
                      : order.status === 'Delivered'
                      ? 'bg-emerald-600'
                      : 'bg-emerald-500 animate-pulse'
                  }`}
                />
                <h3 className="font-bold text-base text-slate-900">
                  {isCancelled
                    ? 'Order Cancelled'
                    : order.status === 'Delivered'
                    ? `Delivered on ${order.estimatedDelivery}`
                    : order.status === 'Shipped'
                    ? `In Transit • Expected by ${order.estimatedDelivery}`
                    : order.status === 'Processing'
                    ? `Packed & Ready for Dispatch • Est. ${order.estimatedDelivery}`
                    : `Order Confirmed • Estimated Delivery: ${order.estimatedDelivery}`}
                </h3>
              </div>
              <p className="text-xs text-gray-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  {order.isPaid ? 'Paid' : 'Payable'} via <strong className="text-slate-700">{order.paymentMethod}</strong>
                </span>
                <span>•</span>
                <span>
                  Courier: <span className="font-semibold text-slate-800">{order.courierPartner || 'Blue Dart Express'}</span>
                </span>
                {order.trackingNumber && (
                  <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 px-2 py-0.5 rounded font-mono font-bold text-[10px] border border-amber-200">
                    <Truck className="w-3 h-3" /> AWB: {order.trackingNumber}
                  </span>
                )}
              </p>
            </div>

            {canCancel && !isTrackedHighlight && (
              <button
                onClick={() => handleCancelOrder(order.orderId)}
                disabled={cancellingId === order.orderId}
                className="text-xs text-red-600 hover:text-red-700 font-semibold border border-red-200 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors w-fit cursor-pointer disabled:opacity-50"
              >
                {cancellingId === order.orderId ? 'Cancelling...' : 'Cancel Order'}
              </button>
            )}
          </div>

          {/* Tracking Progress Bar */}
          {!isCancelled && (
            <div className="mb-8 px-1 sm:px-6">
              <div className="relative">
                <div className="overflow-hidden h-2 mb-4 text-xs flex rounded-full bg-gray-200">
                  <div
                    style={{ width: `${Math.max(8, progressPct)}%` }}
                    className="shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center bg-emerald-500 transition-all duration-500"
                  />
                </div>
                <div className="flex justify-between text-[11px] font-bold text-gray-400">
                  <span className={`flex items-center gap-1 ${order.trackingStep >= 0 ? 'text-emerald-700 font-extrabold' : ''}`}>
                    <CheckCircle2 className="w-3.5 h-3.5" /> Ordered
                  </span>
                  <span className={`flex items-center gap-1 ${order.trackingStep >= 1 ? 'text-emerald-700 font-extrabold' : ''}`}>
                    <Package className="w-3.5 h-3.5" /> Packed
                  </span>
                  <span className={`flex items-center gap-1 ${order.trackingStep >= 2 ? 'text-emerald-700 font-extrabold' : ''}`}>
                    <Truck className="w-3.5 h-3.5" /> Shipped
                  </span>
                  <span className={`flex items-center gap-1 ${order.trackingStep >= 3 ? 'text-emerald-700 font-extrabold' : ''}`}>
                    <MapPin className="w-3.5 h-3.5" /> Delivered
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Order Items List */}
          <div className="space-y-4">
            {(order.items || []).map((item, idx) => (
              <div
                key={`${order.orderId}-${item.id || idx}-${idx}`}
                className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-4 first:pt-0 border-t sm:border-t-0 border-gray-100"
              >
                <div className="flex gap-4 items-center">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-16 h-16 object-contain rounded-xl border border-gray-200 p-1 shrink-0"
                  />
                  <div>
                    <Link
                      to={`/product/${item.id}`}
                      className="text-sm font-bold text-gray-900 hover:text-amber-600 transition-colors line-clamp-1"
                    >
                      {item.name}
                    </Link>
                    {item.variant && <p className="text-xs text-gray-500 mt-0.5">{item.variant}</p>}
                    <p className="text-xs font-extrabold text-slate-900 mt-1">
                      ₹{Number(item.price || 0).toLocaleString('en-IN')}{' '}
                      <span className="font-normal text-gray-400">× {item.quantity}</span>
                    </p>
                  </div>
                </div>

                <div className="flex sm:flex-col gap-2 w-full sm:w-auto">
                  <button
                    onClick={() => handleBuyAgain(item)}
                    className="flex-1 sm:flex-initial bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold border border-amber-300 px-4 py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {reorderedId === item.id ? 'Added to Cart!' : 'Buy it Again'}
                  </button>
                  <Link
                    to={`/product/${item.id}`}
                    className="flex-1 sm:flex-initial bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 px-4 py-2 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors"
                  >
                    View Item
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24">
      {actionToast && (
        <div
          className={`fixed top-20 right-4 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-bold flex items-center gap-2 ${
            actionToast.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-950 border-emerald-500 text-emerald-200'
          }`}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionToast.msg}</span>
        </div>
      )}

      {/* Breadcrumb */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <nav className="flex items-center gap-2 text-xs font-semibold text-gray-500">
            <Link to="/" className="hover:text-amber-600">Home</Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
            <span className="text-slate-900 font-bold">Your Orders</span>
          </nav>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {/* Page Title & Tabs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-950 tracking-tight">
              Your Orders &amp; Trackings
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Track shipments, review past supplements, or reorder with 1-click
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-gray-100 p-1 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setActiveTab('all')}
                className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                  activeTab === 'all' ? 'bg-white text-slate-900 shadow-sm font-bold' : 'text-gray-600 hover:text-black'
                }`}
              >
                All Orders ({orders.length})
              </button>
              <button
                onClick={() => setActiveTab('transit')}
                className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                  activeTab === 'transit' ? 'bg-white text-slate-900 shadow-sm font-bold' : 'text-gray-600 hover:text-black'
                }`}
              >
                In Transit
              </button>
              <button
                onClick={() => setActiveTab('delivered')}
                className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                  activeTab === 'delivered' ? 'bg-white text-slate-900 shadow-sm font-bold' : 'text-gray-600 hover:text-black'
                }`}
              >
                Delivered
              </button>
            </div>

            {isAuthenticated && (
              <button
                type="button"
                onClick={() => dispatch(fetchMyOrdersThunk())}
                disabled={loading}
                className="bg-white border border-gray-200 hover:border-amber-400 text-slate-700 hover:text-amber-700 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer disabled:opacity-50"
                title="Refresh latest order status"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-600' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}
          </div>
        </div>

        {/* Direct Order / AWB Tracker Bar */}
        <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 mb-6 shadow-xs">
          <form onSubmit={handleTrackSubmit} className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 shrink-0">
              <Truck className="w-4 h-4 text-amber-600" />
              <span>Track Shipment</span>
            </div>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="Enter Order ID (e.g. MB-2026-62589) or Tracking AWB (e.g. EK-232962286IN)"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-9 pr-3 py-2.5 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            <button
              type="submit"
              disabled={trackingLoading || !trackQuery.trim()}
              className="bg-black hover:bg-slate-900 text-amber-400 font-bold px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {trackingLoading ? 'Tracking...' : 'Track Order'}
            </button>
          </form>

          {trackingError && (
            <div className="mt-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-3.5 py-2.5 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{trackingError}</span>
            </div>
          )}

          {trackedOrder && (
            <div className="mt-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 mb-2">
                Live Tracking Result
              </p>
              {renderOrderCard(trackedOrder, true)}
            </div>
          )}
        </div>

        {/* Session / Auth Prompt if not logged in */}
        {!isAuthenticated && (
          <div className="mb-6 bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Sign in to view all orders linked to your account</p>
                <p className="text-amber-800/80 mt-0.5">
                  If your session expired, sign back in to sync your order history from the database, or use the shipment tracker above.
                </p>
              </div>
            </div>
            <Link
              to="/login"
              className="bg-black hover:bg-slate-900 text-amber-400 font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 w-fit shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" /> Sign In
            </Link>
          </div>
        )}

        {/* Loading State */}
        {loading && orders.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center max-w-lg mx-auto shadow-sm">
            <RefreshCw className="w-8 h-8 text-amber-500 animate-spin mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-800">Loading your orders...</p>
          </div>
        ) : error && orders.length === 0 ? (
          <div className="bg-white rounded-3xl border border-red-200 p-10 text-center max-w-lg mx-auto shadow-sm">
            <AlertCircle className="w-8 h-8 text-red-500 mx-auto mb-3" />
            <h3 className="font-display font-bold text-lg text-slate-900 mb-1">Could not fetch orders</h3>
            <p className="text-xs text-gray-500 mb-5">{error}</p>
            <button
              onClick={() => dispatch(fetchMyOrdersThunk())}
              className="inline-flex items-center gap-2 bg-black hover:bg-slate-900 text-amber-400 font-bold px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Try Again
            </button>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center max-w-lg mx-auto shadow-sm">
            <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-500 flex items-center justify-center mx-auto mb-4">
              <Package className="w-8 h-8" />
            </div>
            <h3 className="font-display font-bold text-xl text-slate-900 mb-2">No Orders Found</h3>
            <p className="text-xs text-gray-500 mb-6">
              {activeTab === 'all'
                ? "You haven't placed any orders yet, or try tracking by Order ID above."
                : 'No orders match this status filter right now.'}
            </p>
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 bg-black hover:bg-slate-900 text-amber-400 font-bold px-6 py-3 rounded-xl text-xs uppercase tracking-wider"
            >
              Start Shopping <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredOrders.map((order) => renderOrderCard(order, false))}
          </div>
        )}
      </div>
    </div>
  );
};

export default OrdersPage;

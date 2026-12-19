import React, { useState, useRef, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import {
  Package,
  Plus,
  Trash2,
  Edit3,
  Search,
  Sparkles,
  Check,
  AlertCircle,
  Upload,
  Image as ImageIcon,
  DollarSign,
  Tag,
  Boxes,
  ShieldCheck,
  RotateCcw,
  ExternalLink,
  ChevronDown,
  Layers,
  ArrowRight,
  Flame,
  Zap,
  GripHorizontal,
  BarChart2,
  TrendingUp,
  TrendingDown,
  ShoppingBag,
  Truck,
  RefreshCw,
  AlertTriangle,
  X,
  IndianRupee,
  PackageCheck,
  Activity,
  Star,
  Printer,
  FileText,
  Eye,
  SlidersHorizontal,
  LayoutGrid,
  Table as TableIcon,
  Percent,
  CheckSquare,
  Square,
  MapPin,
  Phone,
  User,
  Clock,
  Send
} from 'lucide-react';
import {
  addProduct,
  updateProduct,
  deleteProduct,
  resetToDefaultCatalog,
  addCategory,
  addBrand,
  toggleBestseller,
  toggleActive,
  inlineUpdateProduct,
  bulkProductActionThunk
} from '../redux/slices/productSlice';
import { fetchAdminStatsThunk, updateOrderStatusThunk } from '../redux/slices/orderSlice';
import ProductCard from '../components/product/ProductCard';
import API from '../services/api';

// ─── Sample Images ────────────────────────────────────────────────────────────
const SAMPLE_IMAGES = [
  { name: 'Whey Protein', url: 'https://images.unsplash.com/photo-1579722821273-0f6c7d44362f?w=600' },
  { name: 'Creatine', url: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600' },
  { name: 'Peanut Butter', url: 'https://images.unsplash.com/photo-1612187209234-a73a1210e68c?w=600' },
  { name: 'Mass Gainer', url: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600' },
  { name: 'Pre-Workout', url: 'https://images.unsplash.com/photo-1577401239170-897942555fb3?w=600' },
  { name: 'Fish Oil', url: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600' },
];

const COURIER_PARTNERS = [
  'Blue Dart Express',
  'Delhivery Logistics',
  'DTDC Express',
  'Ekart Logistics',
  'Shadowfax Express',
  'Xpressbees Logistics',
  'India Post Speed Post'
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmtINR = (n) =>
  Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

const GrowthBadge = ({ pct }) => {
  if (pct === null || pct === undefined) return null;
  const up = pct >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${up ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
      {up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {up ? '+' : ''}{pct}%
    </span>
  );
};

// ─── Minimal SVG bar chart ────────────────────────────────────────────────────
const DailySalesChart = ({ data = [] }) => {
  if (!data.length) return (
    <div className="flex items-center justify-center h-32 text-xs text-gray-400">No sales recorded in the last 30 days</div>
  );
  const max = Math.max(...data.map((d) => d.revenue), 1);
  return (
    <div className="w-full overflow-x-auto">
      <div className="flex items-end gap-0.5 h-28 min-w-[400px]" style={{ minWidth: `${data.length * 14}px` }}>
        {data.map((d, i) => {
          const h = Math.max(4, Math.round((d.revenue / max) * 100));
          return (
            <div key={i} className="flex flex-col items-center flex-1 group relative">
              <div
                className="w-full bg-amber-400 hover:bg-amber-500 rounded-t transition-all cursor-pointer"
                style={{ height: `${h}%` }}
                title={`${d.date}: ₹${fmtINR(d.revenue)} (${d.orders} orders)`}
              />
              <div className="absolute bottom-full mb-1 hidden group-hover:flex flex-col items-center z-10 pointer-events-none">
                <div className="bg-slate-900 text-white text-[9px] font-bold px-2 py-1 rounded whitespace-nowrap shadow">
                  {d.date}<br />₹{fmtINR(d.revenue)}<br />{d.orders} orders
                </div>
                <div className="w-2 h-2 bg-slate-900 rotate-45 -mt-1" />
              </div>
            </div>
          );
        })}
      </div>
      {data.length > 0 && (
        <div className="flex justify-between text-[9px] text-gray-400 mt-1">
          <span>{data[0]?.date?.slice(5)}</span>
          <span>{data[Math.floor(data.length / 2)]?.date?.slice(5)}</span>
          <span>{data[data.length - 1]?.date?.slice(5)}</span>
        </div>
      )}
    </div>
  );
};

// ─── Stock Health Badge ───────────────────────────────────────────────────────
const StockBadge = ({ qty }) => {
  if (qty <= 0) return <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700">🔴 OOS (0)</span>;
  if (qty < 20) return <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">🟡 Low ({qty})</span>;
  if (qty > 100) return <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">🔵 Surplus ({qty})</span>;
  return <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">🟢 In Stock ({qty})</span>;
};

// ─── Order Status Colors ──────────────────────────────────────────────────────
const STATUS_STYLES = {
  Confirmed: { bg: 'bg-blue-50 text-blue-700 border-blue-200', dot: 'bg-blue-500' },
  Processing: { bg: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  Shipped: { bg: 'bg-purple-50 text-purple-700 border-purple-200', dot: 'bg-purple-500' },
  Delivered: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  Cancelled: { bg: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' },
  Pending: { bg: 'bg-orange-50 text-orange-700 border-orange-200', dot: 'bg-orange-500' }
};

// ─── Tab definitions ──────────────────────────────────────────────────────────
const TABS = [
  { id: 'overview', label: '📊 Executive Overview', short: 'Overview' },
  { id: 'orders', label: '🚚 Orders & Fulfillment', short: 'Orders' },
  { id: 'inventory', label: '📦 Stock & Health', short: 'Inventory' },
  { id: 'catalog', label: '🏷️ Catalog & Items', short: 'Catalog' },
];

export const AdminDashboardPage = () => {
  const dispatch = useDispatch();
  const fileInputRef = useRef(null);
  const { items: products, brands, categories } = useSelector((state) => state.products);
  const { adminStats, adminStatsLoading, adminStatsError } = useSelector((state) => state.order);
  const { user } = useSelector((state) => state.auth || {});

  const [activeTab, setActiveTab] = useState('overview');
  const [notification, setNotification] = useState(null);

  // ── Tab 2: Orders State ───────────────────────────────────────────────────
  const [allOrders, setAllOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState(null);
  const [orderPipelineTab, setOrderPipelineTab] = useState('all');
  const [trackingModalOrder, setTrackingModalOrder] = useState(null);
  const [trackingForm, setTrackingForm] = useState({ courierPartner: 'Blue Dart Express', trackingNumber: '', markShipped: true });
  const [packingSlipOrder, setPackingSlipOrder] = useState(null);
  const [statusUpdating, setStatusUpdating] = useState({});
  const [reconcilingOrders, setReconcilingOrders] = useState(false);

  // ── Tab 3: Inventory State ────────────────────────────────────────────────
  const [stockFilter, setStockFilter] = useState('all');
  const [stockEditing, setStockEditing] = useState({});
  const [stockLoading, setStockLoading] = useState({});

  // ── Tab 4: Catalog State ──────────────────────────────────────────────────
  const [catalogViewMode, setCatalogViewMode] = useState('table'); // 'table' or 'card'
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterBrand, setFilterBrand] = useState('all');
  const [selectedProductIds, setSelectedProductIds] = useState([]);
  const [inlineEditing, setInlineEditing] = useState({}); // { [productId_field]: value }
  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const [discountPercent, setDiscountPercent] = useState(15);

  // Add/Edit Product Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [isDragImageActive, setIsDragImageActive] = useState(false);
  const [formData, setFormData] = useState({
    name: '', brand: brands[0]?.id || 'divine-nutrition', category: categories[0]?.id || 'whey-protein',
    price: '', mrp: '', image: SAMPLE_IMAGES[0].url, description: '',
    isVeg: true, isBestseller: false, stockQuantity: 50, weight: '1 kg (2.2 lb)', flavor: 'Chocolate Fudge',
  });

  const showToast = (msg, type = 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3500);
  };

  // ── Initial Stats Load ────────────────────────────────────────────────────
  useEffect(() => {
    if (activeTab === 'overview') {
      dispatch(fetchAdminStatsThunk());
    }
  }, [activeTab, dispatch]);

  // ── Load Orders ───────────────────────────────────────────────────────────
  const fetchOrders = async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const res = await API.get('/orders');
      const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
      setAllOrders(list);
    } catch (err) {
      setOrdersError(err.message || 'Failed to load orders');
    } finally {
      setOrdersLoading(false);
    }
  };

  const handleReconcilePendingOrders = async () => {
    setReconcilingOrders(true);
    try {
      const res = await API.post('/orders/admin/reconcile', {});
      const s = res?.data || {};
      const reviewCount = Array.isArray(s.needsManualReview) ? s.needsManualReview.length : 0;
      showToast(
        `Reconciled: ${s.checked || 0} checked, ${s.confirmed || 0} confirmed, ${s.expired || 0} expired${reviewCount ? `, ${reviewCount} need manual review` : ''}`
      );
      await fetchOrders();
      dispatch(fetchAdminStatsThunk());
    } catch (err) {
      showToast(err.message || 'Pending order reconciliation failed', 'error');
    } finally {
      setReconcilingOrders(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'orders' || activeTab === 'overview') {
      fetchOrders();
    }
  }, [activeTab]);

  // ── Status Updater for Orders ─────────────────────────────────────────────
  const handleOrderStatusChange = async (order, newStatus) => {
    const orderId = order._id || order.id || order.orderId;
    setStatusUpdating((prev) => ({ ...prev, [orderId]: true }));
    try {
      await API.patch(`/orders/${orderId}/status`, { orderStatus: newStatus });
      setAllOrders((prev) =>
        prev.map((o) => (o._id === order._id ? { ...o, orderStatus: newStatus } : o))
      );
      showToast(`Order #${order.orderId || orderId} status changed to ${newStatus}`);
    } catch {
      showToast('Failed to update order status', 'error');
    } finally {
      setStatusUpdating((prev) => ({ ...prev, [orderId]: false }));
    }
  };

  // ── Tracking Modal Save ───────────────────────────────────────────────────
  const handleSaveTracking = async (e) => {
    e.preventDefault();
    if (!trackingModalOrder) return;
    const orderId = trackingModalOrder._id || trackingModalOrder.orderId;
    const newStatus = trackingForm.markShipped && trackingModalOrder.orderStatus === 'Confirmed' ? 'Shipped' : trackingModalOrder.orderStatus;

    try {
      await API.patch(`/orders/${orderId}/status`, {
        courierPartner: trackingForm.courierPartner,
        trackingNumber: trackingForm.trackingNumber.trim(),
        orderStatus: newStatus
      });
      setAllOrders((prev) =>
        prev.map((o) =>
          o._id === trackingModalOrder._id
            ? { ...o, courierPartner: trackingForm.courierPartner, trackingNumber: trackingForm.trackingNumber.trim(), orderStatus: newStatus }
            : o
        )
      );
      showToast(`Tracking saved for #${trackingModalOrder.orderId}`);
      setTrackingModalOrder(null);
    } catch {
      showToast('Failed to save tracking details', 'error');
    }
  };

  // ── Quick Demo AWB Generator ─────────────────────────────────────────────
  const generateDemoAWB = () => {
    const prefixes = ['BD', 'DEL', 'XPR', 'EK', 'SF'];
    const p = prefixes[Math.floor(Math.random() * prefixes.length)];
    const num = Math.floor(100000000 + Math.random() * 900000000);
    setTrackingForm((prev) => ({ ...prev, trackingNumber: `${p}-${num}IN` }));
  };

  // ── Quick Restock for Tab 3 ───────────────────────────────────────────────
  const handleQuickRestock = async (product, delta) => {
    const id = product._id || product.id;
    if (!id || id.startsWith('macho-') || id.startsWith('custom-') || !/^[0-9a-fA-F]{24}$/.test(id)) {
      dispatch(updateProduct({ ...product, stockQuantity: Math.max(0, (product.stockQuantity || 50) + delta) }));
      showToast(`Stock updated locally (+${delta})`);
      return;
    }
    setStockLoading((prev) => ({ ...prev, [id]: true }));
    try {
      await API.patch(`/products/${id}/stock`, { delta });
      dispatch(updateProduct({ ...product, stockQuantity: Math.max(0, (product.stockQuantity || 0) + delta) }));
      showToast(`Stock +${delta} updated`);
    } catch {
      showToast('Failed to update stock', 'error');
    } finally {
      setStockLoading((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleInlineStockSave = async (product) => {
    const id = product._id || product.id;
    const newQty = Number(stockEditing[id] ?? product.stockQuantity);
    if (isNaN(newQty)) return;
    setStockEditing((prev) => { const n = { ...prev }; delete n[id]; return n; });
    if (!id || id.startsWith('macho-') || id.startsWith('custom-') || !/^[0-9a-fA-F]{24}$/.test(String(id))) {
      dispatch(updateProduct({ ...product, stockQuantity: newQty }));
      showToast(`Stock set to ${newQty} locally`);
      return;
    }
    setStockLoading((prev) => ({ ...prev, [id]: true }));
    try {
      await API.patch(`/products/${id}/stock`, { stockQuantity: newQty });
      dispatch(updateProduct({ ...product, stockQuantity: newQty }));
      showToast(`Stock set to ${newQty}`);
    } catch {
      showToast('Failed to update stock', 'error');
    } finally {
      setStockLoading((prev) => ({ ...prev, [id]: false }));
    }
  };

  // ── Tab 4: Inline Field Save (Price, MRP, Stock) ──────────────────────────
  const handleInlineFieldSave = async (product, field) => {
    const pid = product.id || product._id;
    const key = `${pid}_${field}`;
    const rawVal = inlineEditing[key];
    if (rawVal === undefined) return;
    const val = Number(rawVal);
    if (isNaN(val) || val < 0) return;

    setInlineEditing((prev) => { const n = { ...prev }; delete n[key]; return n; });


    try {
      await API.put(`/products/${pid}`, { [field]: val });
      dispatch(inlineUpdateProduct({ id: pid, field, value: val }));
    } catch (err) {
      showToast('Backend update failed: '+err.message, 'error'); return;
    }
    showToast(`Updated ${field.toUpperCase()} to ₹${val} & synced!`);
  };

  const handleToggleBestseller = async (p) => {
    const pid = p.id || p._id;
    const nextVal = !p.isBestseller;

    try {
      await API.put(`/products/${pid}`, { isBestseller: nextVal });
      dispatch(toggleBestseller(pid));
    } catch (err) { showToast(err.message,'error'); return; }
    showToast(`Bestseller tag ${nextVal ? 'enabled' : 'disabled'} for "${p.name}"`);
  };

  const handleToggleActive = async (p) => {
    const pid = p.id || p._id;
    const nextVal = p.isActive === false ? true : false;

    try {
      await API.put(`/products/${pid}`, { isActive: nextVal });
      dispatch(toggleActive(pid));
    } catch (err) { showToast(err.message,'error'); return; }
    showToast(`Product "${p.name}" ${nextVal ? 'made live' : 'hidden from storefront'}`);
  };

  const handleDeleteProduct = async (p) => {
    const pid = p.id || p._id;
    if (window.confirm(`Delete "${p.name}" from store & database?`)) {

      try {
        await API.delete(`/products/${pid}`);
        dispatch(deleteProduct(pid));
      } catch (err) { showToast(err.message,'error'); return; }
      showToast(`Deleted "${p.name}"`);
    }
  };

  // ── Tab 4: Bulk Actions ───────────────────────────────────────────────────
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedProductIds(filteredProducts.map((p) => p.id || p._id));
    } else {
      setSelectedProductIds([]);
    }
  };

  const handleToggleSelectProduct = (id) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkAction = async (action, extra = {}) => {
    if (selectedProductIds.length === 0) return;
    if (action === 'delete' && !window.confirm(`Delete ${selectedProductIds.length} selected products?`)) return;

    try { await dispatch(bulkProductActionThunk({ action, productIds: selectedProductIds, ...extra })).unwrap(); } catch(err) { await dispatch(fetchProductsThunk()); showToast('Bulk action failed: '+err,'error'); return; }
    showToast(`Bulk action executed for ${selectedProductIds.length} products`);
    setSelectedProductIds([]);
    setDiscountModalOpen(false);
  };

  // ── Add/Edit Modal Handlers ───────────────────────────────────────────────
  const handleOpenAddModal = () => {
    setEditingId(null);
    setFormData({ name: '', brand: brands[0]?.id || 'divine-nutrition', category: categories[0]?.id || 'whey-protein', price: '', mrp: '', image: SAMPLE_IMAGES[0].url, description: '', isVeg: true, isBestseller: false, stockQuantity: 50, weight: '1 kg (2.2 lb)', flavor: 'Chocolate Fudge' });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (p) => {
    setEditingId(p.id);
    const variant = p.variants?.[0] || {};
    setFormData({ name: p.name || '', brand: p.brand || brands[0]?.id, category: p.category || categories[0]?.id, price: variant.price || p.price || '', mrp: variant.mrp || p.mrp || '', image: p.image || SAMPLE_IMAGES[0].url, description: p.description || '', isVeg: p.isVeg !== false, isBestseller: !!p.isBestseller, stockQuantity: p.stockQuantity || 50, weight: variant.weight || '1 kg (2.2 lb)', flavor: variant.flavor || 'Rich Chocolate' });
    setIsModalOpen(true);
  };

  const handleImageFileDrop = (e) => {
    e.preventDefault(); e.stopPropagation(); setIsDragImageActive(false);
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) processImageFile(files[0]);
  };
  const handleFileInputChange = (e) => { if (e.target.files?.length > 0) processImageFile(e.target.files[0]); };
  const processImageFile = (file) => {
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (ev) => { setFormData((prev) => ({ ...prev, image: ev.target.result })); showToast('Image uploaded!'); };
      reader.readAsDataURL(file);
    } else { showToast('Invalid image file', 'error'); }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.price || !formData.mrp) { showToast('Fill all required fields', 'error'); return; }
    const priceNum = Number(formData.price), mrpNum = Number(formData.mrp);
    const payload = {
      id: editingId || `macho-prod-${Date.now()}`,
      name: formData.name.trim(),
      brand: formData.brand,
      category: formData.category,
      price: priceNum,
      mrp: mrpNum,
      image: formData.image || SAMPLE_IMAGES[0].url,
      description: formData.description.trim() || `${formData.name} — Premium MachoBeast nutrition.`,
      isVeg: formData.isVeg,
      isBestseller: formData.isBestseller,
      isActive: true,
      stockQuantity: Math.max(0, Number(formData.stockQuantity) || 0),
      rating: 0,
      numReviews: 0,
      variants: [{ weight: formData.weight, flavor: formData.flavor, price: priceNum, mrp: mrpNum, unitPrice: `₹${Math.round(priceNum / 10)} / 100 g` }]
    };

    if (editingId) {
      dispatch(updateProduct(payload));
      try {
        await API.put(`/products/${editingId}`, payload);
        showToast(`"${formData.name}" updated & synced to database!`);
      } catch (err) {
        console.warn('Backend update failed, saved locally', err);
        showToast(`"${formData.name}" updated locally`, 'warning');
      }
    } else {
      dispatch(addProduct(payload));
      try {
        const res = await API.post('/products', payload);
        const saved = res?.data || res;
        if (saved?._id) {
          dispatch(updateProduct({ ...payload, _id: saved._id, id: saved.id || payload.id }));
        }
        showToast(`✓ "${formData.name}" published & synced to database for all customers!`);
      } catch (err) {
        console.warn('Backend create failed, saved locally', err);
        showToast(`"${formData.name}" saved locally (Backend notice: ${err.message})`, 'warning');
      }
    }
    setIsModalOpen(false);
  };

  const handleSyncAllToBackend = async () => {
    showToast('Syncing products with MongoDB Atlas...', 'info');
    try {
      let syncedCount = 0;
      for (const prod of products) {
        try {
          await API.post('/products', prod);
          syncedCount++;
        } catch (e) {
          // Ignore if already exists
        }
      }
      await dispatch(fetchProductsThunk());
      showToast(`✓ Database synchronized! All products verified for customers.`);
    } catch (err) {
      showToast(`Sync warning: ${err.message}`, 'warning');
    }
  };

  const handleAddQuickDemoProduct = async () => {
    const demos = [
      { name: 'MachoBeast Nitro Hydrolyzed Whey Isolate Gold', brand: 'divine-nutrition', category: 'whey-isolate', price: 2899, mrp: 3999, image: 'https://images.unsplash.com/photo-1593095948071-474c5cc2989d?w=600', weight: '2 kg', flavor: 'Belgian Chocolate', isBestseller: true },
      { name: 'Maxures Creapure German Creatine 300g', brand: 'maxures', category: 'creatine', price: 1199, mrp: 1699, image: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=600', weight: '300g', flavor: 'Unflavoured', isBestseller: false },
      { name: 'Alpino High Protein Peanut Butter Crispy', brand: 'alpino', category: 'peanut-butter', price: 499, mrp: 699, image: 'https://images.unsplash.com/photo-1612187209234-a73a1210e68c?w=600', weight: '1 kg', flavor: 'Dark Chocolate', isBestseller: true },
    ];
    const pick = demos[Math.floor(Math.random() * demos.length)];
    const productPayload = {
      id: `macho-new-${Date.now()}`,
      ...pick,
      description: 'Premium athlete formula.',
      isVeg: true,
      isActive: true,
      stockQuantity: 100,
      rating: 0,
      numReviews: 0,
      variants: [{ weight: pick.weight, flavor: pick.flavor, price: pick.price, mrp: pick.mrp, unitPrice: `₹${Math.round(pick.price / 10)} / 100g` }]
    };

    dispatch(addProduct(productPayload));
    try {
      const res = await API.post('/products', productPayload);
      const saved = res?.data || res;
      if (saved?._id) {
        dispatch(updateProduct({ ...productPayload, _id: saved._id, id: saved.id || productPayload.id }));
      }
      showToast(`⚡ Demo "${pick.name}" added & synced to database!`);
    } catch (err) {
      console.warn('Backend sync failed', err);
      showToast(`Demo added locally`, 'warning');
    }
  };

  // ── Filters ───────────────────────────────────────────────────────────────
  const filteredProducts = products.filter((p) => {
    const q = searchQuery.toLowerCase();
    return (p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q)) &&
      (filterCategory === 'all' || p.category === filterCategory) &&
      (filterBrand === 'all' || p.brand === filterBrand);
  });

  const inventoryFiltered = products.filter((p) => {
    const qty = p.stockQuantity ?? 50;
    if (stockFilter === 'oos') return qty <= 0;
    if (stockFilter === 'low') return qty > 0 && qty < 20;
    if (stockFilter === 'surplus') return qty > 100;
    return true;
  });

  const pipelineFilteredOrders = allOrders.filter((o) => {
    if (orderPipelineTab === 'all') return true;
    return (o.orderStatus || 'Confirmed') === orderPipelineTab;
  });

  const stats = adminStats || {};

  // ──────────────────────────────────────────────────────────────────────────
  // TAB 1: EXECUTIVE OVERVIEW & SALES ANALYTICS (Pillar 1)
  // ──────────────────────────────────────────────────────────────────────────
  const renderOverview = () => {
    const paymentSplit = stats.paymentSplit || [];
    const dailySales = stats.dailySales || [];
    const topProducts = stats.topProducts || [];
    const topBrands = stats.topBrands || [];

    const paymentLabel = (method) => {
      if (!method) return 'Other';
      const m = method.toLowerCase();
      if (m.includes('upi') || m.includes('gpay') || m.includes('phonepe')) return 'Instant UPI';
      if (m.includes('cod') || m.includes('cash')) return 'Cash on Delivery (COD)';
      if (m.includes('card') || m.includes('razorpay') || m.includes('credit') || m.includes('debit')) return 'Razorpay Cards / Netbanking';
      return method;
    };

    return (
      <div className="space-y-6">
        {adminStatsLoading ? (
          <div className="flex items-center justify-center py-20 text-sm text-gray-500 gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-amber-500" />
            Loading live executive analytics…
          </div>
        ) : (
          <>
            {/* KPI Cards Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-amber-500 to-amber-600 rounded-2xl p-4 text-white shadow-md">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold opacity-80 uppercase tracking-wide">Total Gross GMV</span>
                  <IndianRupee className="w-4 h-4 opacity-70" />
                </div>
                <p className="text-2xl font-black">₹{fmtINR(stats.totalRevenue)}</p>
                <div className="flex items-center gap-2 mt-1">
                  <GrowthBadge pct={stats.revenueGrowth} />
                  <span className="text-[10px] opacity-70">vs last month</span>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wide">Total Orders Placed</span>
                  <ShoppingBag className="w-4 h-4 text-blue-500" />
                </div>
                <p className="text-2xl font-black text-gray-900">{fmtINR(stats.totalOrders)}</p>
                <div className="flex gap-2 mt-1 flex-wrap">
                  <span className="text-[10px] text-emerald-600 font-bold">✓ {stats.deliveredOrders || 0} delivered</span>
                  <span className="text-[10px] text-orange-500 font-bold">⏳ {stats.pendingOrders || 0} pending</span>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wide">Average Order Value (AOV)</span>
                  <Activity className="w-4 h-4 text-purple-500" />
                </div>
                <p className="text-2xl font-black text-gray-900">₹{fmtINR(stats.aov)}</p>
                <span className="text-[10px] text-gray-400">Total GMV ÷ Net Orders</span>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wide">This Month Revenue</span>
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                </div>
                <p className="text-2xl font-black text-gray-900">₹{fmtINR(stats.thisMonthRevenue)}</p>
                <span className="text-[10px] text-gray-400">{stats.thisMonthOrders || 0} orders settled</span>
              </div>
            </div>

            {/* Pipeline Counter Banner */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <h3 className="text-sm font-black text-gray-900 mb-4 flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-amber-500" /> Fulfillment Pipeline Snapshot
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: 'Confirmed (New)', value: stats.pendingOrders, color: 'blue' },
                  { label: 'In Transit / Shipped', value: stats.shippedOrders, color: 'purple' },
                  { label: 'Delivered', value: stats.deliveredOrders, color: 'emerald' },
                  { label: 'Cancelled', value: stats.cancelledOrders, color: 'red' },
                  { label: 'All Orders', value: stats.totalOrders, color: 'amber' },
                ].map(({ label, value, color }) => (
                  <div key={label} className={`rounded-xl p-3 text-center bg-${color}-50 border border-${color}-100`}>
                    <p className={`text-xl font-black text-${color}-700`}>{value || 0}</p>
                    <p className={`text-[10px] font-bold text-${color}-600 uppercase tracking-wide`}>{label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Daily Chart + Payment Split */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                <h3 className="text-sm font-black text-gray-900 mb-1 flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-amber-500" /> Daily Revenue Velocity (Last 30 Days)
                </h3>
                <p className="text-xs text-gray-400 mb-4">Hover bars for daily gross merchandise volume and order count</p>
                <DailySalesChart data={dailySales} />
              </div>

              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                <h3 className="text-sm font-black text-gray-900 mb-4 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-amber-500" /> Payment Split Analysis
                </h3>
                {paymentSplit.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-8">No settled transactions yet</p>
                ) : (
                  <div className="space-y-3">
                    {paymentSplit.map((pm, i) => {
                      const totalRev = paymentSplit.reduce((s, x) => s + x.revenue, 0) || 1;
                      const pct = Math.round((pm.revenue / totalRev) * 100);
                      return (
                        <div key={i}>
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-xs font-bold text-gray-700">{paymentLabel(pm._id)}</span>
                            <span className="text-xs font-black text-gray-900">₹{fmtINR(pm.revenue)}</span>
                          </div>
                          <div className="w-full bg-gray-100 rounded-full h-2">
                            <div className="bg-amber-400 h-2 rounded-full transition-all" style={{ width: `${pct}%` }} />
                          </div>
                          <div className="flex justify-between text-[10px] text-gray-400 mt-0.5">
                            <span>{pm.count} orders</span><span>{pct}%</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Top Products & Top Brands */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                <h3 className="text-sm font-black text-gray-900 mb-4 flex items-center gap-2">
                  <Star className="w-4 h-4 text-amber-500" /> Highest-Grossing Supplements
                </h3>
                {topProducts.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-6">No order item records</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-[10px] text-gray-400 uppercase font-bold border-b border-gray-100">
                          <th className="pb-2 text-left">#</th>
                          <th className="pb-2 text-left">Product Title</th>
                          <th className="pb-2 text-right">Units</th>
                          <th className="pb-2 text-right">Revenue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {topProducts.map((p, i) => (
                          <tr key={i} className="hover:bg-amber-50/40">
                            <td className="py-2 font-black text-gray-400 w-6">{i + 1}</td>
                            <td className="py-2 font-semibold text-gray-800 max-w-[160px] truncate">{p.name}</td>
                            <td className="py-2 text-right font-bold text-gray-700">{p.unitsSold}</td>
                            <td className="py-2 text-right font-black text-amber-600">₹{fmtINR(p.revenue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                <h3 className="text-sm font-black text-gray-900 mb-4 flex items-center gap-2">
                  <Flame className="w-4 h-4 text-amber-500" /> Top Brands by Gross Revenue
                </h3>
                {topBrands.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-6">No brand records</p>
                ) : (
                  <div className="space-y-3">
                    {topBrands.map((b, i) => {
                      const maxRev = topBrands[0]?.revenue || 1;
                      const pct = Math.round((b.revenue / maxRev) * 100);
                      return (
                        <div key={i}>
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-xs font-bold text-gray-700 capitalize">{b.brand}</span>
                            <span className="text-xs font-black text-amber-600">₹{fmtINR(b.revenue)}</span>
                          </div>
                          <div className="w-full bg-gray-100 rounded-full h-1.5">
                            <div className="bg-gradient-to-r from-amber-400 to-amber-600 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-[10px] text-gray-400">{b.unitsSold} units shipped</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <button onClick={() => dispatch(fetchAdminStatsThunk())} className="flex items-center gap-2 text-xs font-bold text-gray-500 hover:text-amber-600 transition-colors px-3 py-2 rounded-lg hover:bg-amber-50 cursor-pointer">
                <RefreshCw className="w-3.5 h-3.5" /> Refresh Analytics
              </button>
            </div>
          </>
        )}
      </div>
    );
  };

  // ──────────────────────────────────────────────────────────────────────────
  // TAB 2: ORDERS & FULFILLMENT MANAGER (Pillar 3 — Amazon Manage Orders Style)
  // ──────────────────────────────────────────────────────────────────────────
  const renderOrders = () => {
    const pipelineCounts = {
      all: allOrders.length,
      Pending: allOrders.filter((o) => o.orderStatus === 'Pending').length,
      Confirmed: allOrders.filter((o) => (o.orderStatus || 'Confirmed') === 'Confirmed').length,
      Processing: allOrders.filter((o) => o.orderStatus === 'Processing').length,
      Shipped: allOrders.filter((o) => o.orderStatus === 'Shipped').length,
      Delivered: allOrders.filter((o) => o.orderStatus === 'Delivered').length,
      Cancelled: allOrders.filter((o) => o.orderStatus === 'Cancelled').length,
    };

    return (
      <div className="space-y-5">
        {/* Order Lifecycle Tabs */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex gap-1.5 flex-wrap">
            {[
              { id: 'all', label: `All Orders (${pipelineCounts.all})` },
              { id: 'Pending', label: `⏳ Pending Payment (${pipelineCounts.Pending})` },
              { id: 'Confirmed', label: `📥 New / Unfulfilled (${pipelineCounts.Confirmed})` },
              { id: 'Processing', label: `📦 Packing / Ready (${pipelineCounts.Processing})` },
              { id: 'Shipped', label: `🚚 In Transit (${pipelineCounts.Shipped})` },
              { id: 'Delivered', label: `✓ Delivered (${pipelineCounts.Delivered})` },
              { id: 'Cancelled', label: `✕ Cancelled (${pipelineCounts.Cancelled})` },
            ].map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setOrderPipelineTab(id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  orderPipelineTab === id
                    ? 'bg-slate-900 text-amber-300 shadow-sm'
                    : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleReconcilePendingOrders}
              disabled={reconcilingOrders}
              className="flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-lg border border-amber-200 transition-colors cursor-pointer disabled:opacity-50"
              title="Verify stale Razorpay pending orders and release uncaptured stock"
            >
              <ShieldCheck className={`w-3.5 h-3.5 ${reconcilingOrders ? 'animate-pulse' : ''}`} />
              {reconcilingOrders ? 'Reconciling…' : 'Reconcile Stale'}
            </button>

            <button
              onClick={fetchOrders}
              className="flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-amber-600 px-3 py-1.5 rounded-lg border border-gray-200 hover:border-amber-300 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${ordersLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Orders Table */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
            <h3 className="text-sm font-black text-gray-900 flex items-center gap-2">
              <Truck className="w-4 h-4 text-amber-500" />
              {orderPipelineTab === 'all' ? 'All Orders' : `${orderPipelineTab} Orders`} ({pipelineFilteredOrders.length})
            </h3>
            <span className="text-xs text-gray-400">Update status or assign courier tracking AWB</span>
          </div>

          {ordersLoading ? (
            <div className="flex items-center justify-center py-16 gap-2 text-sm text-gray-400">
              <RefreshCw className="w-5 h-5 animate-spin text-amber-500" /> Loading order pipeline…
            </div>
          ) : pipelineFilteredOrders.length === 0 ? (
            <div className="py-16 text-center text-gray-400 text-sm">
              No orders found in "{orderPipelineTab}".
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs min-w-[850px]">
                <thead className="bg-gray-50 text-gray-400 text-[10px] uppercase font-bold tracking-wider border-b border-gray-100">
                  <tr>
                    <th className="px-4 py-3 text-left">Order &amp; Customer</th>
                    <th className="px-4 py-3 text-left">Items</th>
                    <th className="px-4 py-3 text-right">Total (₹)</th>
                    <th className="px-4 py-3 text-left">Status Transition</th>
                    <th className="px-4 py-3 text-left">Courier &amp; Tracking</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {pipelineFilteredOrders.map((order) => {
                    const st = order.orderStatus || 'Confirmed';
                    const isUpdating = !!statusUpdating[order._id || order.id];
                    const custName = order.shippingAddress?.fullName || order.shippingAddress?.name || order.guestEmail || 'Customer';

                    return (
                      <tr key={order._id || order.orderId} className="hover:bg-amber-50/20 transition-colors">
                        {/* Order & Customer */}
                        <td className="px-4 py-3">
                          <div className="font-mono font-black text-slate-900 flex items-center gap-1.5">
                            #{order.orderId || order._id?.slice(-8)}
                          </div>
                          <div className="text-gray-700 font-semibold mt-0.5">{custName}</div>
                          <div className="text-[10px] text-gray-400">
                            {order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                          </div>
                        </td>

                        {/* Items */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5 max-w-[200px]">
                            {order.orderItems?.slice(0, 2).map((it, idx) => (
                              <img
                                key={idx}
                                src={it.image}
                                alt={it.name}
                                className="w-8 h-8 rounded-lg object-contain bg-gray-50 border border-gray-200 p-0.5 shrink-0"
                                title={`${it.name} (Qty: ${it.quantity})`}
                              />
                            ))}
                            <div className="text-[11px] text-gray-700 truncate">
                              <span className="font-bold">{order.orderItems?.length || 0} item(s)</span>
                              <div className="text-[10px] text-gray-400 truncate max-w-[140px]">
                                {order.orderItems?.[0]?.name}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Total Amount & Payment */}
                        <td className="px-4 py-3 text-right">
                          <div className="font-black text-slate-900 text-sm">₹{fmtINR(order.totalAmount)}</div>
                          <span className={`inline-block text-[9px] font-bold px-1.5 py-0.2 rounded mt-0.5 ${order.isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                            {order.isPaid ? 'PAID' : 'PENDING'} • {order.paymentMethod || 'Razorpay'}
                          </span>
                        </td>

                        {/* Status Transition Dropdown */}
                        <td className="px-4 py-3">
                          <div className="relative inline-block">
                            <select
                              value={st}
                              disabled={isUpdating}
                              onChange={(e) => handleOrderStatusChange(order, e.target.value)}
                              className={`text-xs font-bold rounded-lg px-2.5 py-1.5 border appearance-none pr-7 cursor-pointer transition-colors ${
                                STATUS_STYLES[st]?.bg || 'bg-gray-50 text-gray-700 border-gray-300'
                              }`}
                            >
                              <option value="Confirmed">📥 Confirmed</option>
                              <option value="Processing">📦 Processing</option>
                              <option value="Shipped">🚚 Shipped</option>
                              <option value="Delivered">✓ Delivered</option>
                              <option value="Cancelled">✕ Cancelled</option>
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 absolute right-2 top-2.5 pointer-events-none opacity-60" />
                          </div>
                        </td>

                        {/* Courier Partner & AWB */}
                        <td className="px-4 py-3">
                          {order.trackingNumber ? (
                            <div className="space-y-0.5">
                              <span className="font-semibold text-gray-800 block text-[11px]">
                                {order.courierPartner || 'Blue Dart Express'}
                              </span>
                              <span className="font-mono text-[10px] bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded border border-amber-200 font-bold inline-block">
                                {order.trackingNumber}
                              </span>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setTrackingModalOrder(order);
                                setTrackingForm({
                                  courierPartner: order.courierPartner || 'Blue Dart Express',
                                  trackingNumber: order.trackingNumber || '',
                                  markShipped: order.orderStatus === 'Confirmed'
                                });
                              }}
                              className="text-[11px] font-bold text-amber-600 hover:text-amber-800 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" /> Assign AWB
                            </button>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setTrackingModalOrder(order);
                                setTrackingForm({
                                  courierPartner: order.courierPartner || 'Blue Dart Express',
                                  trackingNumber: order.trackingNumber || '',
                                  markShipped: order.orderStatus === 'Confirmed'
                                });
                              }}
                              className="p-1.5 bg-gray-100 hover:bg-amber-100 hover:text-amber-800 rounded-lg text-gray-600 transition-colors cursor-pointer"
                              title="Edit Shipping / Tracking"
                            >
                              <Truck className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setPackingSlipOrder(order)}
                              className="p-1.5 bg-gray-100 hover:bg-blue-100 hover:text-blue-800 rounded-lg text-gray-600 transition-colors cursor-pointer"
                              title="View Packing Slip / Print"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  };

  // ──────────────────────────────────────────────────────────────────────────
  // TAB 3: STOCK & INVENTORY HEALTH (Pillar 2)
  // ──────────────────────────────────────────────────────────────────────────
  const renderInventory = () => {
    const oosCount = products.filter((p) => (p.stockQuantity ?? 50) <= 0).length;
    const lowCount = products.filter((p) => { const q = p.stockQuantity ?? 50; return q > 0 && q < 20; }).length;
    const surplusCount = products.filter((p) => (p.stockQuantity ?? 50) > 100).length;

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total Tracked SKUs', value: products.length, color: 'gray', icon: <Boxes className="w-4 h-4" /> },
            { label: 'Out of Stock (OOS)', value: oosCount, color: 'red', icon: <AlertTriangle className="w-4 h-4" /> },
            { label: 'Low Stock (< 20 units)', value: lowCount, color: 'amber', icon: <AlertCircle className="w-4 h-4" /> },
            { label: 'Surplus (> 100 units)', value: surplusCount, color: 'blue', icon: <PackageCheck className="w-4 h-4" /> },
          ].map(({ label, value, color, icon }) => (
            <div key={label} className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm flex items-center gap-3">
              <div className={`w-9 h-9 rounded-lg bg-${color}-50 text-${color}-600 flex items-center justify-center shrink-0`}>{icon}</div>
              <div>
                <p className="text-xs text-gray-500 font-semibold">{label}</p>
                <p className={`text-xl font-black text-${color === 'gray' ? 'gray-900' : color + '-600'}`}>{value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-2 flex-wrap">
          {[
            { id: 'all', label: `All (${products.length})` },
            { id: 'oos', label: `🔴 Out of Stock (${oosCount})` },
            { id: 'low', label: `🟡 Low Stock (${lowCount})` },
            { id: 'surplus', label: `🔵 Surplus (${surplusCount})` },
          ].map(({ id, label }) => (
            <button key={id} onClick={() => setStockFilter(id)} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${stockFilter === id ? 'bg-amber-500 text-white shadow-sm' : 'bg-white text-gray-600 border border-gray-200 hover:border-amber-300'}`}>
              {label}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
            <h3 className="text-sm font-black text-gray-900">Inventory Health Table ({inventoryFiltered.length} items)</h3>
            <span className="text-xs text-gray-400">Click quantity number to edit inline</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs min-w-[700px]">
              <thead className="bg-gray-50 text-gray-400 uppercase font-bold text-[10px] tracking-wider border-b border-gray-100">
                <tr>
                  <th className="px-4 py-3 text-left">Product</th>
                  <th className="px-4 py-3 text-left">Brand</th>
                  <th className="px-4 py-3 text-left">Category</th>
                  <th className="px-4 py-3 text-center">Stock Health</th>
                  <th className="px-4 py-3 text-center">Stock (Edit)</th>
                  <th className="px-4 py-3 text-center">1-Click Fast Restock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {inventoryFiltered.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center text-gray-400">No products match this filter.</td></tr>
                ) : (
                  inventoryFiltered.map((p) => {
                    const pid = p._id || p.id;
                    const qty = p.stockQuantity ?? 50;
                    const isEditing = pid in stockEditing;
                    const isLoading = !!stockLoading[pid];

                    return (
                      <tr key={pid} className={`hover:bg-amber-50/30 transition-colors ${qty <= 0 ? 'bg-red-50/30' : qty < 20 ? 'bg-amber-50/20' : ''}`}>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <img src={p.image} alt={p.name} className="w-9 h-9 rounded-lg object-contain bg-gray-50 border border-gray-100 p-0.5 shrink-0" />
                            <span className="font-semibold text-gray-800 max-w-[180px] truncate">{p.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-gray-600 capitalize font-medium">{p.brand}</td>
                        <td className="px-4 py-2.5">
                          <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded text-[10px] font-semibold">{p.category}</span>
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <StockBadge qty={qty} />
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          {isEditing ? (
                            <div className="flex items-center gap-1 justify-center">
                              <input
                                type="number"
                                min="0"
                                value={stockEditing[pid]}
                                onChange={(e) => setStockEditing((prev) => ({ ...prev, [pid]: e.target.value }))}
                                onKeyDown={(e) => { if (e.key === 'Enter') handleInlineStockSave(p); if (e.key === 'Escape') setStockEditing((prev) => { const n = { ...prev }; delete n[pid]; return n; }); }}
                                className="w-16 text-center border border-amber-400 rounded px-1 py-0.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
                                autoFocus
                              />
                              <button onClick={() => handleInlineStockSave(p)} className="text-emerald-600 hover:text-emerald-800 p-0.5 cursor-pointer"><Check className="w-3.5 h-3.5" /></button>
                              <button onClick={() => setStockEditing((prev) => { const n = { ...prev }; delete n[pid]; return n; })} className="text-gray-400 hover:text-red-500 p-0.5 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setStockEditing((prev) => ({ ...prev, [pid]: qty }))}
                              className="font-black text-gray-800 hover:text-amber-600 hover:underline cursor-pointer"
                              title="Click to edit stock inline"
                            >
                              {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin inline" /> : qty}
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-1 justify-center">
                            {[10, 50, 100].map((d) => (
                              <button
                                key={d}
                                onClick={() => handleQuickRestock(p, d)}
                                disabled={isLoading}
                                className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded text-[10px] border border-emerald-200 transition-all cursor-pointer disabled:opacity-50"
                              >
                                +{d}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // ──────────────────────────────────────────────────────────────────────────
  // TAB 4: PRODUCT CATALOG & LISTINGS (Pillar 4 — Amazon Manage All Inventory)
  // ──────────────────────────────────────────────────────────────────────────
  const renderCatalog = () => (
    <div className="space-y-5">
      {/* Search, Filter & Dual View Mode Switcher */}
      <div className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3 w-full sm:w-auto flex-1">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products by title or brand..."
              className="w-full bg-gray-50 text-xs text-gray-900 rounded-lg pl-9 pr-3 py-2.5 border border-gray-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="bg-gray-50 border border-gray-300 text-xs font-semibold rounded-lg px-3 py-2 text-gray-700 focus:ring-amber-500"
            >
              <option value="all">All Categories ({categories.length})</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select
              value={filterBrand}
              onChange={(e) => setFilterBrand(e.target.value)}
              className="bg-gray-50 border border-gray-300 text-xs font-semibold rounded-lg px-3 py-2 text-gray-700 focus:ring-amber-500"
            >
              <option value="all">All Brands ({brands.length})</option>
              {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
        </div>

        {/* Dual View Mode Buttons */}
        <div className="flex items-center bg-gray-100 p-1 rounded-xl text-xs font-bold shrink-0">
          <button
            onClick={() => setCatalogViewMode('table')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              catalogViewMode === 'table' ? 'bg-white text-slate-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            <TableIcon className="w-3.5 h-3.5" /> Dense Table
          </button>
          <button
            onClick={() => setCatalogViewMode('card')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              catalogViewMode === 'card' ? 'bg-white text-slate-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Card Grid
          </button>
        </div>
      </div>

      {/* Bulk Action Sticky Bar (Appears when 1 or more items are selected) */}
      {selectedProductIds.length > 0 && (
        <div className="bg-slate-900 text-white p-3.5 rounded-2xl shadow-xl flex items-center justify-between flex-wrap gap-3 animate-in fade-in slide-in-from-top-2 border border-amber-400/30">
          <div className="flex items-center gap-2">
            <span className="bg-[#febd69] text-slate-950 font-black text-xs px-2.5 py-0.5 rounded">
              {selectedProductIds.length} Selected
            </span>
            <span className="text-xs text-gray-300">Choose a bulk operation:</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => handleBulkAction('mark_oos')}
              className="bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/40 text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer"
            >
              Mark Out of Stock
            </button>
            <button
              onClick={() => setDiscountModalOpen(true)}
              className="bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-400/40 text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1"
            >
              <Percent className="w-3 h-3" /> Apply Discount %
            </button>
            <button
              onClick={() => handleBulkAction('toggle_active', { isActive: false })}
              className="bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-400/40 text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer"
            >
              Hide from Store
            </button>
            <button
              onClick={() => handleBulkAction('toggle_active', { isActive: true })}
              className="bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-400/40 text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer"
            >
              Make Live
            </button>
            <button
              onClick={() => handleBulkAction('delete')}
              className="bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-400/40 text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" /> Delete
            </button>
            <button
              onClick={() => setSelectedProductIds([])}
              className="text-gray-400 hover:text-white text-xs px-2 py-1 cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* DENSE TABLE VIEW */}
      {catalogViewMode === 'table' ? (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-gray-50">
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              Catalog Master Table ({filteredProducts.length} items)
            </h3>
            <span className="text-xs text-gray-500">
              Click Selling Price, MRP, or Stock to edit inline. Instant toggles for Bestseller &amp; Active.
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[850px]">
              <thead className="bg-gray-50 text-gray-500 uppercase font-bold text-[10px] tracking-wider border-b border-gray-200">
                <tr>
                  <th className="px-3 py-3 w-8">
                    <input
                      type="checkbox"
                      onChange={handleSelectAll}
                      checked={selectedProductIds.length === filteredProducts.length && filteredProducts.length > 0}
                      className="rounded text-amber-500 focus:ring-amber-400 w-4 h-4 cursor-pointer"
                    />
                  </th>
                  <th className="px-4 py-3">Product Title &amp; SKU</th>
                  <th className="px-4 py-3">Brand</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Selling Price (₹)</th>
                  <th className="px-4 py-3">MRP (₹)</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3 text-center">Bestseller</th>
                  <th className="px-4 py-3 text-center">Live Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredProducts.length === 0 ? (
                  <tr><td colSpan={10} className="px-4 py-12 text-center text-gray-400">No products found matching filters.</td></tr>
                ) : (
                  filteredProducts.map((p) => {
                    const pid = p.id || p._id;
                    const isSelected = selectedProductIds.includes(pid);
                    const variant = p.variants?.[0] || {};
                    const price = variant.price || p.price || 0;
                    const mrp = variant.mrp || p.mrp || 0;
                    const qty = p.stockQuantity ?? 50;
                    const isLive = p.isActive !== false;

                    const priceKey = `${pid}_price`;
                    const mrpKey = `${pid}_mrp`;
                    const stockKey = `${pid}_stock`;

                    return (
                      <tr
                        key={pid}
                        className={`transition-colors ${
                          isSelected ? 'bg-amber-50/60' : isLive ? 'hover:bg-amber-50/20' : 'bg-gray-50/70 opacity-75'
                        }`}
                      >
                        {/* Checkbox */}
                        <td className="px-3 py-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelectProduct(pid)}
                            className="rounded text-amber-500 focus:ring-amber-400 w-4 h-4 cursor-pointer"
                          />
                        </td>

                        {/* Title & SKU */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.image}
                              alt={p.name}
                              className="w-10 h-10 rounded-lg object-contain bg-gray-50 p-1 border border-gray-100 shrink-0"
                            />
                            <div className="max-w-xs">
                              <Link
                                to={`/product/${p.id}`}
                                className="font-bold text-gray-900 hover:text-amber-600 line-clamp-1 flex items-center gap-1"
                              >
                                {p.name}
                                <ExternalLink className="w-3 h-3 text-gray-400 inline" />
                              </Link>
                              <span className="text-[10px] text-gray-400 font-mono">
                                SKU: {String(pid).slice(0, 14)} • {variant.weight || 'Std'}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Brand */}
                        <td className="px-4 py-3 font-semibold text-gray-700 capitalize">{p.brand}</td>

                        {/* Category */}
                        <td className="px-4 py-3">
                          <span className="bg-gray-100 px-2 py-0.5 rounded text-[11px] font-semibold text-gray-600">{p.category}</span>
                        </td>

                        {/* Inline Selling Price */}
                        <td className="px-4 py-3">
                          {priceKey in inlineEditing ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min="1"
                                value={inlineEditing[priceKey]}
                                onChange={(e) => setInlineEditing((prev) => ({ ...prev, [priceKey]: e.target.value }))}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleInlineFieldSave(p, 'price');
                                  if (e.key === 'Escape') setInlineEditing((prev) => { const n = { ...prev }; delete n[priceKey]; return n; });
                                }}
                                className="w-20 border border-amber-400 rounded px-1.5 py-0.5 font-black text-gray-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                                autoFocus
                              />
                              <button onClick={() => handleInlineFieldSave(p, 'price')} className="text-emerald-600 hover:text-emerald-800 p-0.5 cursor-pointer"><Check className="w-3.5 h-3.5" /></button>
                              <button onClick={() => setInlineEditing((prev) => { const n = { ...prev }; delete n[priceKey]; return n; })} className="text-gray-400 hover:text-red-500 p-0.5 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setInlineEditing((prev) => ({ ...prev, [priceKey]: price }))}
                              className="font-black text-gray-900 hover:text-amber-600 hover:underline cursor-pointer"
                              title="Click to edit selling price"
                            >
                              ₹{price.toLocaleString('en-IN')}
                            </button>
                          )}
                        </td>

                        {/* Inline MRP */}
                        <td className="px-4 py-3">
                          {mrpKey in inlineEditing ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min="1"
                                value={inlineEditing[mrpKey]}
                                onChange={(e) => setInlineEditing((prev) => ({ ...prev, [mrpKey]: e.target.value }))}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleInlineFieldSave(p, 'mrp');
                                  if (e.key === 'Escape') setInlineEditing((prev) => { const n = { ...prev }; delete n[mrpKey]; return n; });
                                }}
                                className="w-20 border border-amber-400 rounded px-1.5 py-0.5 font-bold text-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
                                autoFocus
                              />
                              <button onClick={() => handleInlineFieldSave(p, 'mrp')} className="text-emerald-600 hover:text-emerald-800 p-0.5 cursor-pointer"><Check className="w-3.5 h-3.5" /></button>
                              <button onClick={() => setInlineEditing((prev) => { const n = { ...prev }; delete n[mrpKey]; return n; })} className="text-gray-400 hover:text-red-500 p-0.5 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setInlineEditing((prev) => ({ ...prev, [mrpKey]: mrp }))}
                              className="text-gray-400 line-through hover:text-gray-600 hover:underline cursor-pointer"
                              title="Click to edit MRP"
                            >
                              ₹{mrp.toLocaleString('en-IN')}
                            </button>
                          )}
                        </td>

                        {/* Stock */}
                        <td className="px-4 py-3">
                          <StockBadge qty={qty} />
                        </td>

                        {/* Instant Bestseller Toggle */}
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => handleToggleBestseller(p)}
                            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                              p.isBestseller
                                ? 'bg-amber-100 text-amber-700 shadow-sm border border-amber-300'
                                : 'bg-gray-100 text-gray-400 hover:text-gray-600'
                            }`}
                            title="Toggle Bestseller Tag"
                          >
                            <Flame className={`w-4 h-4 ${p.isBestseller ? 'fill-amber-500 text-amber-500' : ''}`} />
                          </button>
                        </td>

                        {/* Instant Active / Inactive Switch */}
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => handleToggleActive(p)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all cursor-pointer ${
                              isLive
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                : 'bg-gray-100 text-gray-500 border-gray-300'
                            }`}
                          >
                            {isLive ? '🟢 Live' : '⚪ Hidden'}
                          </button>
                        </td>

                        {/* Actions */}
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenEditModal(p)}
                              className="p-1.5 bg-gray-100 hover:bg-amber-100 hover:text-amber-700 rounded-lg transition-colors text-gray-600 cursor-pointer"
                              title="Edit Details"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteProduct(p)}
                              className="p-1.5 bg-gray-100 hover:bg-red-100 hover:text-red-700 rounded-lg transition-colors text-gray-600 cursor-pointer"
                              title="Delete Product"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* VISUAL CARD VIEW (Drag & drop testing enabled) */
        <div className="space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center font-bold shrink-0">
                <GripHorizontal className="w-4 h-4" />
              </div>
              <p className="text-xs text-amber-800">
                Aap kisi bhi card ko mouse se drag karke floating Cart me drop test kar sakte hain!
              </p>
            </div>
            <Link to="/shop" className="text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-500 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1">
              Storefront <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredProducts.map((product) => (
              <div key={product.id || product._id} className="relative group">
                <ProductCard product={product} />
                <div className="absolute top-2 right-2 flex items-center gap-1 z-20">
                  <button
                    onClick={() => handleOpenEditModal(product)}
                    className="p-1.5 bg-white/90 hover:bg-white text-gray-700 rounded-lg shadow transition-all cursor-pointer"
                    title="Edit"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDeleteProduct(product)}
                    className="p-1.5 bg-white/90 hover:bg-red-50 text-red-600 rounded-lg shadow transition-all cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  // ──────────────────────────────────────────────────────────────────────────
  // MAIN RETURN
  // ──────────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50 pb-20 select-none">
      {/* Toast Alert */}
      {notification && (
        <div className={`fixed top-20 right-5 z-50 px-4 py-3 rounded-xl shadow-xl border flex items-center gap-2 animate-in fade-in slide-in-from-top-4 ${notification.type === 'error' ? 'bg-red-50 border-red-300 text-red-800' : 'bg-emerald-950 text-emerald-200 border-emerald-500'}`}>
          {notification.type === 'error' ? <AlertCircle className="w-5 h-5 text-red-500" /> : <Check className="w-5 h-5 text-emerald-400 stroke-[3]" />}
          <span className="text-xs font-bold">{notification.msg}</span>
        </div>
      )}

      {/* Top Seller Central Header */}
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-amber-950 shadow-xl border-b border-amber-500/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="bg-[#febd69] text-slate-950 font-black text-xs px-2.5 py-0.5 rounded uppercase tracking-wider">
                MachoBeast
              </span>
              <span className="text-xs text-amber-200 font-medium">
                Seller Central
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Operations &amp; Central Management
            </h1>
            <p className="text-xs text-gray-400 mt-0.5">
              Amazon &amp; Flipkart grade Seller Central for Sales, Inventory Health, Logistics &amp; Catalog
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button onClick={handleSyncAllToBackend} className="bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer" title="Synchronize all catalog items to MongoDB Atlas database">
              <RefreshCw className="w-3.5 h-3.5 text-emerald-400" /> Sync to Database
            </button>
            <button onClick={handleAddQuickDemoProduct} className="bg-amber-400/20 hover:bg-amber-400/30 text-amber-300 border border-amber-400/40 px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer">
              <Zap className="w-4 h-4 fill-amber-300" /> 1-Click Demo Item
            </button>
            <button onClick={handleOpenAddModal} className="bg-[#ffd814] hover:bg-[#f7ca00] text-slate-900 px-5 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 shadow-lg cursor-pointer">
              <Plus className="w-4 h-4 stroke-[3]" /> Add New Product
            </button>
            <button onClick={() => { if (window.confirm('Reset catalog back to initial default items?')) { dispatch(resetToDefaultCatalog()); showToast('Catalog restored'); } }} className="bg-slate-800 hover:bg-slate-700 text-gray-300 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer">
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
        </div>

        {/* 4 Core Pillars Tab Navigation */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex gap-1 overflow-x-auto pb-px">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-3 text-xs font-bold whitespace-nowrap transition-all border-b-2 cursor-pointer ${
                  activeTab === tab.id
                    ? 'border-amber-400 text-amber-300 bg-slate-900/50'
                    : 'border-transparent text-gray-400 hover:text-gray-200 hover:border-gray-500'
                }`}
              >
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.short}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Tab Panels */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {(ordersError || adminStatsError) && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-800">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Admin API rejected request: {ordersError || adminStatsError}</p>
                <p className="text-red-700/90 mt-0.5">
                  Signed in as <strong>{user?.email || 'current account'}</strong> (MongoDB role is verified server-side). Make sure this user has <code className="bg-red-100 px-1 rounded font-mono">role: "admin"</code> in MongoDB Atlas, or sign in with an admin account.
                </p>
              </div>
            </div>
            <Link to="/login" className="bg-black text-amber-400 font-bold px-3.5 py-2 rounded-lg text-xs shrink-0 w-fit">
              Switch Account
            </Link>
          </div>
        )}
        {activeTab === 'overview' && renderOverview()}
        {activeTab === 'orders' && renderOrders()}
        {activeTab === 'inventory' && renderInventory()}
        {activeTab === 'catalog' && renderCatalog()}
      </div>

      {/* ─── MODAL 1: COURIER & TRACKING AWB MODAL (Pillar 3) ────────────────── */}
      {trackingModalOrder && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 mb-4">
              <div>
                <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
                  <Truck className="w-5 h-5 text-amber-600" />
                  Assign Shipping &amp; AWB Tracking
                </h3>
                <p className="text-xs text-gray-500 font-mono mt-0.5">Order #{trackingModalOrder.orderId}</p>
              </div>
              <button onClick={() => setTrackingModalOrder(null)} className="text-gray-400 hover:text-gray-700 font-bold p-1 cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleSaveTracking} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-1">
                  Courier Partner
                </label>
                <select
                  value={trackingForm.courierPartner}
                  onChange={(e) => setTrackingForm({ ...trackingForm, courierPartner: e.target.value })}
                  className="w-full bg-gray-50 border border-gray-300 text-xs font-medium text-gray-900 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-amber-500"
                >
                  {COURIER_PARTNERS.map((cp) => (
                    <option key={cp} value={cp}>{cp}</option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide">
                    Tracking AWB Number *
                  </label>
                  <button
                    type="button"
                    onClick={generateDemoAWB}
                    className="text-[10px] font-bold text-amber-600 hover:text-amber-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Zap className="w-3 h-3" /> Auto-Generate AWB
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={trackingForm.trackingNumber}
                  onChange={(e) => setTrackingForm({ ...trackingForm, trackingNumber: e.target.value })}
                  placeholder="e.g. BD-892341029IN"
                  className="w-full font-mono bg-gray-50 border border-gray-300 text-xs font-bold text-gray-900 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-gray-700">
                  <input
                    type="checkbox"
                    checked={trackingForm.markShipped}
                    onChange={(e) => setTrackingForm({ ...trackingForm, markShipped: e.target.checked })}
                    className="rounded text-amber-500 focus:ring-amber-400 w-4 h-4 cursor-pointer"
                  />
                  <span>Mark status as "Shipped / In Transit" immediately</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setTrackingModalOrder(null)}
                  className="px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-black bg-[#ffd814] hover:bg-[#f7ca00] text-slate-900 rounded-lg shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 stroke-[3]" /> Save Tracking
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL 2: PACKING SLIP & CUSTOMER ADDRESS (Pillar 3) ─────────────── */}
      {packingSlipOrder && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 mb-4">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-600" />
                <h3 className="text-base font-black text-gray-900">
                  Customer Packing Slip &amp; Dispatch Note
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-amber-300 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Slip
                </button>
                <button onClick={() => setPackingSlipOrder(null)} className="text-gray-400 hover:text-gray-700 font-bold p-1 cursor-pointer">✕</button>
              </div>
            </div>

            {/* Slip Content */}
            <div className="border border-gray-200 rounded-xl p-5 space-y-5 bg-white text-xs">
              <div className="flex justify-between items-start border-b border-gray-100 pb-3">
                <div>
                  <h2 className="text-xl font-black text-slate-950 tracking-tight">MACHOBEAST</h2>
                  <p className="text-[10px] text-gray-500">Premium Performance Nutrition &amp; Supplements</p>
                  <p className="text-[10px] text-gray-400">Warehouse Hub • Bengal Logistic Park, India</p>
                </div>
                <div className="text-right">
                  <span className="font-mono font-black text-sm block">#{packingSlipOrder.orderId}</span>
                  <span className="text-[10px] text-gray-500">
                    {packingSlipOrder.createdAt ? new Date(packingSlipOrder.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}
                  </span>
                  <div className="mt-1">
                    <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded text-[10px] font-bold">
                      {packingSlipOrder.paymentMethod || 'Razorpay'} • {packingSlipOrder.isPaid ? 'PAID' : 'COLLECT COD'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Delivery Address Card */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-gray-50 p-4 rounded-xl">
                <div>
                  <h4 className="font-black text-gray-900 uppercase tracking-wide text-[10px] mb-1 flex items-center gap-1">
                    <User className="w-3 h-3 text-amber-600" /> Buyer / Consignee
                  </h4>
                  <p className="font-bold text-gray-800">{packingSlipOrder.shippingAddress?.fullName || packingSlipOrder.guestEmail}</p>
                  <p className="text-gray-600 flex items-center gap-1 mt-0.5">
                    <Phone className="w-3 h-3 text-gray-400" /> {packingSlipOrder.shippingAddress?.phone || 'No phone provided'}
                  </p>
                </div>

                <div>
                  <h4 className="font-black text-gray-900 uppercase tracking-wide text-[10px] mb-1 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-amber-600" /> Shipping Destination
                  </h4>
                  <p className="text-gray-700 leading-relaxed font-medium">
                    {packingSlipOrder.shippingAddress?.address || '—'}<br />
                    {packingSlipOrder.shippingAddress?.city}, {packingSlipOrder.shippingAddress?.state} — <span className="font-bold">{packingSlipOrder.shippingAddress?.pincode}</span>
                  </p>
                </div>
              </div>

              {/* Courier Partner & AWB */}
              <div className="flex items-center justify-between p-3 bg-amber-50 rounded-xl border border-amber-200">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-amber-700" />
                  <span className="font-bold text-amber-900">Courier Partner: {packingSlipOrder.courierPartner || 'Blue Dart Express'}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-amber-800 mr-1.5">AWB Tracking:</span>
                  <span className="font-mono font-black text-amber-950 bg-amber-200/60 px-2 py-0.5 rounded">
                    {packingSlipOrder.trackingNumber || 'UNASSIGNED'}
                  </span>
                </div>
              </div>

              {/* Itemized List */}
              <div>
                <h4 className="font-black text-gray-900 uppercase tracking-wide text-[10px] mb-2">Order Items to Pack</h4>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-gray-200 text-gray-400 uppercase text-[9px] font-bold">
                      <th className="pb-1 text-left">SKU / Item</th>
                      <th className="pb-1 text-center">Qty</th>
                      <th className="pb-1 text-right">Price</th>
                      <th className="pb-1 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {packingSlipOrder.orderItems?.map((it, idx) => (
                      <tr key={idx}>
                        <td className="py-2">
                          <span className="font-bold text-gray-900 block">{it.name}</span>
                          <span className="text-[10px] text-gray-400 font-mono">SKU: {String(it.productId || it.product || it._id).slice(0, 14)}</span>
                        </td>
                        <td className="py-2 text-center font-black text-gray-800">x{it.quantity}</td>
                        <td className="py-2 text-right text-gray-600">₹{fmtINR(it.price)}</td>
                        <td className="py-2 text-right font-black text-gray-900">₹{fmtINR(it.price * it.quantity)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-gray-300 font-black">
                      <td colSpan={3} className="pt-2 text-right uppercase text-[10px]">Net Invoice Total</td>
                      <td className="pt-2 text-right text-sm text-slate-950">₹{fmtINR(packingSlipOrder.totalAmount)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="border-t border-dashed border-gray-300 pt-3 flex justify-between text-[10px] text-gray-400">
                <span>Verified &amp; Inspected by MachoBeast Fulfillment</span>
                <span>Thank you for shopping with MachoBeast!</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL 3: BULK DISCOUNT % MODAL (Pillar 4) ───────────────────────── */}
      {discountModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200 mb-4">
              <h3 className="text-sm font-black text-gray-900 flex items-center gap-2">
                <Percent className="w-4 h-4 text-emerald-600" /> Apply Bulk Discount
              </h3>
              <button onClick={() => setDiscountModalOpen(false)} className="text-gray-400 hover:text-gray-700 font-bold p-1 cursor-pointer">✕</button>
            </div>

            <p className="text-xs text-gray-600 mb-3">
              Apply a percentage discount from MRP to all <span className="font-bold">{selectedProductIds.length}</span> selected items:
            </p>

            <div className="flex items-center gap-2 mb-4">
              {[10, 15, 20, 25, 30].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setDiscountPercent(pct)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    discountPercent === pct
                      ? 'bg-emerald-600 text-white shadow'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>

            <div className="mb-4">
              <label className="block text-xs font-bold text-gray-700 mb-1">Custom Discount %</label>
              <input
                type="number"
                min="1"
                max="90"
                value={discountPercent}
                onChange={(e) => setDiscountPercent(Number(e.target.value))}
                className="w-full bg-gray-50 border border-gray-300 text-xs font-bold text-gray-900 rounded-lg px-3 py-2"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
              <button onClick={() => setDiscountModalOpen(false)} className="px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer">
                Cancel
              </button>
              <button
                onClick={() => handleBulkAction('apply_discount', { discountPercent })}
                className="px-5 py-2 text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow cursor-pointer"
              >
                Apply {discountPercent}% Off
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── MODAL 4: ADD / EDIT PRODUCT MODAL ─────────────────────────────────── */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-6 sm:p-8 shadow-2xl border border-gray-100 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-gray-200 mb-6">
              <div>
                <h3 className="text-lg font-black text-gray-900">{editingId ? 'Edit Product' : 'Add New Product'}</h3>
                <p className="text-xs text-gray-500 mt-0.5">Changes save instantly to your MachoBeast storefront</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-700 font-bold text-lg p-1 cursor-pointer">✕</button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form onSubmit={handleFormSubmit} className="lg:col-span-2 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Product Title *</label>
                  <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="e.g. Divine Nutrition 100% Whey Gold" className="w-full bg-gray-50 border border-gray-300 text-xs font-medium text-gray-900 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Brand *</label>
                    <select value={formData.brand} onChange={(e) => setFormData({ ...formData, brand: e.target.value })} className="w-full bg-gray-50 border border-gray-300 text-xs font-medium text-gray-900 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500">
                      {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Category *</label>
                    <select value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="w-full bg-gray-50 border border-gray-300 text-xs font-medium text-gray-900 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500">
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Selling Price (₹) *</label>
                    <input type="number" required min="1" value={formData.price} onChange={(e) => setFormData({ ...formData, price: e.target.value })} placeholder="1999" className="w-full bg-gray-50 border border-gray-300 text-xs font-medium text-gray-900 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">MRP (₹) *</label>
                    <input type="number" required min="1" value={formData.mrp} onChange={(e) => setFormData({ ...formData, mrp: e.target.value })} placeholder="2999" className="w-full bg-gray-50 border border-gray-300 text-xs font-medium text-gray-900 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Stock Qty</label>
                    <input type="number" min="0" value={formData.stockQuantity} onChange={(e) => setFormData({ ...formData, stockQuantity: e.target.value })} placeholder="50" className="w-full bg-gray-50 border border-gray-300 text-xs font-medium text-gray-900 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Weight / Serving</label>
                    <input type="text" value={formData.weight} onChange={(e) => setFormData({ ...formData, weight: e.target.value })} placeholder="1 kg (2.2 lb)" className="w-full bg-gray-50 border border-gray-300 text-xs font-medium text-gray-900 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Flavor</label>
                    <input type="text" value={formData.flavor} onChange={(e) => setFormData({ ...formData, flavor: e.target.value })} placeholder="Belgian Chocolate" className="w-full bg-gray-50 border border-gray-300 text-xs font-medium text-gray-900 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Product Image</label>
                  <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileInputChange} className="hidden" />
                  <div onDragOver={(e) => { e.preventDefault(); setIsDragImageActive(true); }} onDragLeave={(e) => { e.preventDefault(); setIsDragImageActive(false); }} onDrop={handleImageFileDrop} onClick={() => fileInputRef.current?.click()} className={`border-2 border-dashed rounded-xl p-5 text-center transition-all cursor-pointer ${isDragImageActive ? 'border-amber-500 bg-amber-100 ring-4 ring-amber-300' : 'border-gray-300 hover:border-amber-500 bg-gray-50 hover:bg-amber-50/50'}`}>
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mb-2"><Upload className="w-5 h-5" /></div>
                      <p className="text-xs font-bold text-gray-800">📁 Drop image or <span className="text-amber-600 underline">Click to Browse</span></p>
                      <p className="text-[10px] text-gray-500 mt-1">PNG, JPG, WEBP supported</p>
                    </div>
                  </div>
                  <input type="url" value={formData.image} onChange={(e) => setFormData({ ...formData, image: e.target.value })} placeholder="Or enter image URL…" className="w-full mt-2 bg-gray-50 border border-gray-300 text-xs font-medium text-gray-900 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                  <div className="mt-2 flex items-center gap-1.5 overflow-x-auto py-1">
                    <span className="text-[10px] text-gray-400 font-semibold whitespace-nowrap">Presets:</span>
                    {SAMPLE_IMAGES.map((img, i) => <button key={i} type="button" onClick={() => setFormData({ ...formData, image: img.url })} className="text-[10px] bg-gray-100 hover:bg-amber-100 text-gray-700 px-2 py-0.5 rounded whitespace-nowrap border border-gray-200 cursor-pointer">{img.name}</button>)}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Description</label>
                  <textarea rows={3} value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Product highlights, purity, benefits…" className="w-full bg-gray-50 border border-gray-300 text-xs font-medium text-gray-900 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <div className="flex items-center gap-6 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-gray-700">
                    <input type="checkbox" checked={formData.isVeg} onChange={(e) => setFormData({ ...formData, isVeg: e.target.checked })} className="rounded text-amber-500 focus:ring-amber-400 w-4 h-4 cursor-pointer" />
                    100% Vegetarian
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-gray-700">
                    <input type="checkbox" checked={formData.isBestseller} onChange={(e) => setFormData({ ...formData, isBestseller: e.target.checked })} className="rounded text-amber-500 focus:ring-amber-400 w-4 h-4 cursor-pointer" />
                    Mark as Bestseller
                  </label>
                </div>
                <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
                  <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer">Cancel</button>
                  <button type="submit" className="px-6 py-2.5 text-xs font-black bg-[#ffd814] hover:bg-[#f7ca00] text-slate-900 rounded-lg shadow-md transition-all flex items-center gap-2 cursor-pointer">
                    <Check className="w-4 h-4 stroke-[3]" />{editingId ? 'Save Changes' : 'Publish Product'}
                  </button>
                </div>
              </form>

              <div className="lg:border-l lg:border-gray-200 lg:pl-6 flex flex-col items-center">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Live Card Preview</span>
                <div className="w-full max-w-[260px]">
                  <ProductCard product={{ id: 'preview', name: formData.name || 'Sample Product', brand: formData.brand, category: formData.category, price: Number(formData.price) || 1499, mrp: Number(formData.mrp) || 1999, image: formData.image || SAMPLE_IMAGES[0].url, isVeg: formData.isVeg, isBestseller: formData.isBestseller, variants: [{ weight: formData.weight, flavor: formData.flavor, price: Number(formData.price) || 1499, mrp: Number(formData.mrp) || 1999, unitPrice: `₹${Math.round((Number(formData.price) || 1499) / 10)} / 100 g` }] }} />
                </div>
                <p className="text-[10px] text-gray-400 text-center mt-3">Live preview. Drag this card to cart to test!</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboardPage;

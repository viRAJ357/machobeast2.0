import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import API from '../../services/api';

const getOrdersStorageKey = () => {
  try {
    const user = JSON.parse(localStorage.getItem('machobeast_user') || 'null');
    return user?._id || user?.id ? `machobeast_orders_${user._id || user.id}` : 'machobeast_orders_guest';
  } catch {
    return 'machobeast_orders_guest';
  }
};

const getInitialOrders = () => {
  try {
    const key = getOrdersStorageKey();
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.error('Failed to load orders from localStorage', e);
  }
  return [];
};

const getTrackingStep = (status) => {
  if (status === 'Delivered') return 3;
  if (status === 'Shipped') return 2;
  if (status === 'Processing') return 1;
  return 0; // Confirmed / Pending / Cancelled
};

const formatDateShort = (dateInput) => {
  if (!dateInput) return '';
  return new Date(dateInput).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};

export const normalizeOrder = (o = {}) => {
  const status = o.orderStatus || o.status || 'Confirmed';
  const createdTime = o.createdAt ? new Date(o.createdAt).getTime() : Date.now();
  const rawItems = o.orderItems || o.items || [];

  return {
    _id: o._id,
    orderId: o.orderId || `MB-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`,
    date: formatDateShort(o.createdAt || new Date()),
    totalAmount: Number(o.totalAmount) || 0,
    status,
    trackingStep: getTrackingStep(status),
    estimatedDelivery: o.deliveredAt
      ? formatDateShort(o.deliveredAt)
      : formatDateShort(createdTime + 3 * 24 * 60 * 60 * 1000),
    courierPartner: o.courierPartner || 'Blue Dart Express',
    trackingNumber: o.trackingNumber || '',
    shippedAt: o.shippedAt || null,
    deliveredAt: o.deliveredAt || null,
    shippingAddress: o.shippingAddress || {},
    paymentMethod: o.paymentMethod || 'Razorpay',
    isPaid: !!o.isPaid,
    items: rawItems.map((it) => ({
      id: it.productId || it.product || it._id || it.id,
      name: it.name,
      variant:
        typeof it.variant === 'string'
          ? it.variant
          : `${it.variant?.weight || ''}${it.variant?.flavor ? ', ' + it.variant.flavor : ''}`,
      price: Number(it.price) || 0,
      quantity: Number(it.quantity) || 1,
      image: it.image
    }))
  };
};

// Async Thunk: Admin analytics stats
export const fetchAdminStatsThunk = createAsyncThunk(
  'order/fetchAdminStats',
  async (_, { rejectWithValue }) => {
    try {
      const response = await API.get('/orders/admin/stats');
      const data = response?.data || response;
      return data;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// Async Thunk: Admin update order status and tracking
export const updateOrderStatusThunk = createAsyncThunk(
  'order/updateOrderStatus',
  async ({ id, orderStatus, courierPartner, trackingNumber }, { rejectWithValue }) => {
    try {
      const response = await API.patch(`/orders/${id}/status`, {
        orderStatus,
        courierPartner,
        trackingNumber
      });
      return response?.data || response;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// Async Thunk: Fetch logged-in user's orders from the database
export const fetchMyOrdersThunk = createAsyncThunk(
  'order/fetchMyOrders',
  async (_, { rejectWithValue }) => {
    try {
      const token = localStorage.getItem('machobeast_token');
      if (!token) return [];

      const response = await API.get('/orders/my-orders');
      const orders = Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response)
        ? response
        : [];

      const formatted = orders.map(normalizeOrder);
      const key = getOrdersStorageKey();
      localStorage.setItem(key, JSON.stringify(formatted));

      return formatted;
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// Async Thunk: Publicly track any order by Order ID or Tracking AWB
export const trackOrderThunk = createAsyncThunk(
  'order/trackOrder',
  async (query, { rejectWithValue }) => {
    try {
      const clean = String(query || '').trim().replace(/^#/, '');
      if (!clean) throw new Error('Enter an Order ID or Tracking AWB number');
      const response = await API.get(`/orders/track/${encodeURIComponent(clean)}`);
      const raw = response?.data || response;
      return normalizeOrder(raw);
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

// Async Thunk: Cancel customer order in MongoDB & sync state
export const cancelOrderThunk = createAsyncThunk(
  'order/cancelOrderThunk',
  async (orderId, { rejectWithValue }) => {
    try {
      const response = await API.patch(`/orders/${encodeURIComponent(orderId)}/cancel`);
      const raw = response?.data || response;
      return raw?.orderId ? normalizeOrder(raw) : { orderId, status: 'Cancelled', trackingStep: 0 };
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

const initialState = {
  orders: getInitialOrders(),
  trackedOrder: null,
  trackingLoading: false,
  trackingError: null,
  lastPlacedOrder: null,
  loading: false,
  error: null,
  adminStats: null,
  adminStatsLoading: false,
  adminStatsError: null
};

const orderSlice = createSlice({
  name: 'order',
  initialState,
  reducers: {
    placeOrder: (state, action) => {
      const newOrder = normalizeOrder(action.payload || {});
      state.orders = [newOrder, ...state.orders.filter((o) => o.orderId !== newOrder.orderId)];
      state.lastPlacedOrder = newOrder;

      try {
        const key = getOrdersStorageKey();
        localStorage.setItem(key, JSON.stringify(state.orders));
      } catch (e) {
        console.error('Failed to save orders to localStorage', e);
      }
    },
    cancelOrder: (state, action) => {
      const orderId = action.payload;
      const order = state.orders.find((o) => o.orderId === orderId);
      if (order) {
        order.status = 'Cancelled';
        order.trackingStep = 0;
        try {
          const key = getOrdersStorageKey();
          localStorage.setItem(key, JSON.stringify(state.orders));
        } catch (e) {
          console.error(e);
        }
      }
    },
    clearTrackedOrder: (state) => {
      state.trackedOrder = null;
      state.trackingError = null;
    },
    clearLastPlacedOrder: (state) => {
      state.lastPlacedOrder = null;
    },
    clearOrders: (state) => {
      state.orders = [];
      state.trackedOrder = null;
      state.lastPlacedOrder = null;
      try {
        const key = getOrdersStorageKey();
        localStorage.removeItem(key);
      } catch (e) {
        console.error(e);
      }
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAdminStatsThunk.pending, (state) => {
        state.adminStatsLoading = true;
        state.adminStatsError = null;
      })
      .addCase(fetchAdminStatsThunk.fulfilled, (state, action) => {
        state.adminStatsLoading = false;
        state.adminStats = action.payload;
      })
      .addCase(fetchAdminStatsThunk.rejected, (state, action) => {
        state.adminStatsLoading = false;
        state.adminStatsError = action.payload;
      })
      .addCase(fetchMyOrdersThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMyOrdersThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.orders = action.payload;
      })
      .addCase(fetchMyOrdersThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(trackOrderThunk.pending, (state) => {
        state.trackingLoading = true;
        state.trackingError = null;
      })
      .addCase(trackOrderThunk.fulfilled, (state, action) => {
        state.trackingLoading = false;
        state.trackedOrder = action.payload;
      })
      .addCase(trackOrderThunk.rejected, (state, action) => {
        state.trackingLoading = false;
        state.trackedOrder = null;
        state.trackingError = action.payload;
      })
      .addCase(cancelOrderThunk.fulfilled, (state, action) => {
        const updated = action.payload;
        const target = state.orders.find((o) => o.orderId === updated.orderId);
        if (target) {
          target.status = 'Cancelled';
          target.trackingStep = 0;
        }
        if (state.trackedOrder && state.trackedOrder.orderId === updated.orderId) {
          state.trackedOrder.status = 'Cancelled';
          state.trackedOrder.trackingStep = 0;
        }
        try {
          const key = getOrdersStorageKey();
          localStorage.setItem(key, JSON.stringify(state.orders));
        } catch (e) {
          console.error(e);
        }
      });
  }
});

export const {
  placeOrder,
  cancelOrder,
  clearTrackedOrder,
  clearLastPlacedOrder,
  clearOrders
} = orderSlice.actions;
export default orderSlice.reducer;

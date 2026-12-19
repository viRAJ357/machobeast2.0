import express from 'express';
import {
  quoteOrder,
  createRazorpayOrder,
  verifyRazorpayPayment,
  createCodOrder,
  getAllOrders,
  getMyOrders,
  trackOrder,
  cancelMyOrder,
  getAdminDashboardStats,
  updateOrderStatusAndTracking,
  reconcileStaleOrders
} from '../controllers/order.controller.js';
import { protect, optionalProtect, admin } from '../middlewares/auth.middleware.js';

const router = express.Router();

// Order creation routes (authenticated user or guest)
router.post('/quote', optionalProtect, quoteOrder);
router.post('/razorpay-order', optionalProtect, createRazorpayOrder);
router.post('/verify-payment', optionalProtect, verifyRazorpayPayment);
router.post('/cod', optionalProtect, createCodOrder);

// Public order & AWB tracking lookup
router.get('/track/:orderId', trackOrder);

// Authenticated user order history & cancellation
router.get('/my-orders', protect, getMyOrders);
router.patch('/:id/cancel', protect, cancelMyOrder);

// Admin-only routes
router.get('/admin/stats', protect, admin, getAdminDashboardStats);
router.post('/admin/reconcile', protect, admin, reconcileStaleOrders);
router.patch('/:id/status', protect, admin, updateOrderStatusAndTracking);
router.put('/:id/status', protect, admin, updateOrderStatusAndTracking);
router.get('/', protect, admin, getAllOrders);

export default router;

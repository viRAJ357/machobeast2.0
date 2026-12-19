import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import { Order } from '../models/order.model.js';
import { Product } from '../models/product.model.js';
import { ENV } from '../config/env.js';
import { restoreStock } from './checkout.js';
import { assertCapturedPayment } from './paymentValidation.js';

const defaultGatewayFactory = () => {
  if (!ENV.RAZORPAY_KEY_ID || !ENV.RAZORPAY_KEY_SECRET) return null;
  return new Razorpay({ key_id: ENV.RAZORPAY_KEY_ID, key_secret: ENV.RAZORPAY_KEY_SECRET });
};

async function expireAndRestoreOrder(order, { OrderModel, ProductModel, startSession }) {
  const session = await startSession();
  try {
    let expired = false;
    await session.withTransaction(async () => {
      const updated = await OrderModel.findOneAndUpdate(
        { _id: order._id, orderStatus: 'Pending', isPaid: false },
        {
          $set: {
            orderStatus: 'Cancelled',
            stockReserved: false,
            'paymentResult.status': 'Expired',
          },
        },
        { session }
      );
      if (!updated) return;
      if (updated.stockReserved) {
        await restoreStock(updated.orderItems || [], session, ProductModel);
      }
      expired = true;
    });
    return expired;
  } finally {
    await session.endSession();
  }
}

async function confirmCapturedOrder(order, payment, { OrderModel }) {
  assertCapturedPayment(order, payment);
  const paidAt = payment.created_at ? new Date(payment.created_at * 1000) : new Date();
  const saved = await OrderModel.findOneAndUpdate(
    { _id: order._id, orderStatus: 'Pending', isPaid: false },
    {
      $set: {
        isPaid: true,
        paidAt,
        orderStatus: 'Confirmed',
        'paymentResult.status': 'Captured',
        'paymentResult.razorpayPaymentId': payment.id,
        'paymentResult.paidAt': paidAt,
      },
    },
    { new: true }
  );
  return Boolean(saved);
}

/**
 * Reconciles stale pending Razorpay orders past TTL.
 * Confirmed captures are promoted to Confirmed; interrupted Creating orders
 * and authorized-uncaptured payments are preserved for manual review;
 * uncaptured expired orders have their reserved stock restored transactionally.
 */
export async function reconcilePendingOrders({
  OrderModel = Order,
  ProductModel = Product,
  getGateway = defaultGatewayFactory,
  startSession = () => mongoose.startSession(),
  ttlMinutes = ENV.PENDING_ORDER_TTL_MINUTES,
  limit = 100,
  now = Date.now(),
} = {}) {
  const cutoff = new Date(now - ttlMinutes * 60 * 1000);
  const pendingOrders = await OrderModel.find({
    paymentMethod: 'Razorpay',
    orderStatus: 'Pending',
    isPaid: false,
    createdAt: { $lt: cutoff },
  })
    .limit(limit)
    .lean();

  const summary = {
    checked: pendingOrders.length,
    confirmed: 0,
    expired: 0,
    needsManualReview: [],
    errors: [],
  };

  const gateway = getGateway();

  for (const order of pendingOrders) {
    try {
      const rpOrderId = order.paymentResult?.razorpayOrderId;
      const status = order.paymentResult?.status || 'Pending';

      if (status === 'Creating' && !rpOrderId) {
        summary.needsManualReview.push({ orderId: order.orderId, reason: 'interrupted_creating' });
        continue;
      }

      if (rpOrderId) {
        if (!gateway) {
          summary.needsManualReview.push({ orderId: order.orderId, reason: 'gateway_unconfigured' });
          continue;
        }
        const response = await gateway.orders.fetchPayments(rpOrderId);
        const payments = Array.isArray(response?.items) ? response.items : [];
        const captured = payments.find((p) => p?.status === 'captured');
        if (captured) {
          if (await confirmCapturedOrder(order, captured, { OrderModel })) {
            summary.confirmed++;
          }
          continue;
        }
        if (payments.some((p) => p?.status === 'authorized')) {
          summary.needsManualReview.push({ orderId: order.orderId, reason: 'authorized_not_captured' });
          continue;
        }
      }

      if (await expireAndRestoreOrder(order, { OrderModel, ProductModel, startSession })) {
        summary.expired++;
      }
    } catch (err) {
      summary.errors.push({ orderId: order.orderId, message: err.message });
    }
  }

  return summary;
}

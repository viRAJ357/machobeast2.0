import mongoose from 'mongoose';
import Razorpay from 'razorpay';
import crypto from 'crypto';
import { Order } from '../models/order.model.js';
import { Cart } from '../models/cart.model.js';
import { Product } from '../models/product.model.js';
import { ENV } from '../config/env.js';

import { buildQuote, normalizeAddress, reserveStock, restoreStock } from '../utils/checkout.js';
import { reconcilePendingOrders } from '../utils/reconcileOrders.js';
import { ApiError } from '../utils/apiError.js';
import { assertCapturedPayment } from '../utils/paymentValidation.js';

const getRazorpayInstance = () => {
  if (!ENV.RAZORPAY_KEY_ID || !ENV.RAZORPAY_KEY_SECRET) throw new ApiError(503,'Online payments are temporarily unavailable');
  return new Razorpay({ key_id: ENV.RAZORPAY_KEY_ID, key_secret: ENV.RAZORPAY_KEY_SECRET });
};
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const same = (a,b) => typeof a === 'string' && typeof b === 'string' && Buffer.byteLength(a) === Buffer.byteLength(b) && crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b));
const orderId = () => 'MB-' + new Date().getFullYear() + '-' + crypto.randomBytes(12).toString('hex').toUpperCase();
const tokenFor = key => crypto.createHmac('sha256', ENV.JWT_SECRET).update('checkout:' + key).digest('hex');
const checkoutKey = req => {
  const key = req.body.checkoutKey;
  if (typeof key !== 'string' || !/^[a-zA-Z0-9-]{32,80}$/.test(key)) throw new ApiError(400,'Checkout key required');
  return key;
};
const owner = (req,order,key) => order.user ? String(order.user) === String(req.user?._id) : same(order.guestTokenHash, digest(tokenFor(key)));
const safeOrder = order => { const data = order.toObject(); delete data.guestTokenHash; delete data.checkoutKey; delete data.requestHash; return data; };
const clearCustomerCart = async req => { if(req.user?._id) await Cart.findOneAndUpdate({user:req.user._id},{items:[]}).catch(()=>{}); };
export const quoteOrder = async (req,res,next) => {
  try { const quote = await buildQuote(req.body); res.json({success:true,data:quote}); } catch(e){next(e);}
};
async function getOrCreate(req, online) {
  if (ENV.NODE_ENV==='production' && process.env.ENABLE_LIVE_ORDERS!=='true') throw new ApiError(503,'Orders are temporarily paused while launch checks complete');

  const key = checkoutKey(req);
  const address = normalizeAddress(req.body.shippingAddress);
  const guestEmail = req.user?.email || (typeof req.body.guestEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.guestEmail) ? req.body.guestEmail.toLowerCase() : undefined);
  const requestHash = digest(JSON.stringify({
    items: Array.isArray(req.body.items) ? req.body.items.map(i=>({id:i?.id||i?.productId||i?._id,quantity:i?.quantity,variant:i?.variant})) : null,
    address,guestEmail,totalAmount:Number(req.body.totalAmount),couponCode:req.body.couponCode||'',deliverySpeed:req.body.deliverySpeed||'express',online
  }));
  const assertReplay = order => {
    if(!owner(req,order,key) || order.paymentMethod !== (online?'Razorpay':'COD') || order.requestHash!==requestHash)
      throw new ApiError(409,'Checkout key already used with different order details');
    return order;
  };
  let existing = await Order.findOne({checkoutKey:key}).select('+guestTokenHash +requestHash');
  if(existing) return assertReplay(existing);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const quote = await buildQuote(req.body,session);
      if (Math.round(Number(req.body.totalAmount)*100) !== quote.amountPaise) throw new ApiError(409,'Cart price changed. Review the updated quote before ordering.');
      await reserveStock(quote.orderItems,session);
      [existing] = await Order.create([{
        orderId:orderId(), checkoutKey:key, requestHash, guestTokenHash:digest(tokenFor(key)), user:req.user?._id,
        guestEmail, shippingAddress:address, orderItems:quote.orderItems, itemsPrice:quote.itemsPrice,
        shippingPrice:quote.shippingPrice, discountPrice:quote.discountPrice,totalAmount:quote.totalAmount,
        paymentMethod:online ? 'Razorpay' : 'COD', paymentResult:{status:'Pending'},
        orderStatus:online?'Pending':'Confirmed', stockReserved:true
      }],{session});
    });
  } catch(e) {
    if(e.code!==11000 && e.statusCode!==409) throw e;
    existing=await Order.findOne({checkoutKey:key}).select('+guestTokenHash +requestHash');
    if(!existing) throw e;
    assertReplay(existing);
  } finally {await session.endSession();}
  return existing;
}
export const createCodOrder = async (req,res,next) => {
  try { const order=await getOrCreate(req,false); await clearCustomerCart(req); res.status(201).json({success:true,data:safeOrder(order)}); } catch(e){next(e);}
};
export const createRazorpayOrder = async (req,res,next) => {
  try {
    const gateway=getRazorpayInstance();
    const order=await getOrCreate(req,true);
    if(order.isPaid) return res.json({success:true,data:{confirmedOrder:safeOrder(order)}});
    if(order.orderStatus!=='Pending') throw new ApiError(409,'Checkout already processed');
    // Claim creation; if interrupted, reconcile receipt before resetting manually.
    if(!order.paymentResult?.razorpayOrderId){
      const claimed=await Order.findOneAndUpdate({_id:order._id,'paymentResult.status':'Pending'},{$set:{'paymentResult.status':'Creating'}},{new:true});
      if(!claimed) throw new ApiError(409,'Payment initialization in progress. Contact support if it persists.');
      const provider=await gateway.orders.create({amount:Math.round(order.totalAmount*100),currency:'INR',receipt:String(order._id)});
      await Order.updateOne({_id:order._id},{$set:{'paymentResult.razorpayOrderId':provider.id,'paymentResult.status':'AwaitingPayment'}});
      order.paymentResult.razorpayOrderId=provider.id;
    }
    const provider=await gateway.orders.fetch(order.paymentResult.razorpayOrderId);
    res.json({success:true,data:{order:provider,keyId:ENV.RAZORPAY_KEY_ID}});
  } catch(e){next(e);}
};
async function captureOrder(order,paymentId){
  const payment=await getRazorpayInstance().payments.fetch(paymentId);
  assertCapturedPayment(order,payment);
  if(payment.id!==paymentId)throw new ApiError(409,'Payment identifier mismatch');
  const saved=await Order.findOneAndUpdate({_id:order._id,orderStatus:'Pending',isPaid:false},{$set:{isPaid:true,paidAt:new Date(),orderStatus:'Confirmed','paymentResult.status':'Captured','paymentResult.razorpayPaymentId':paymentId,'paymentResult.paidAt':new Date()}},{new:true});
  if(saved) return saved;
  const current=await Order.findById(order._id);
  if(current?.isPaid && current.paymentResult.razorpayPaymentId===paymentId) return current;
  throw new ApiError(409,'Order requires reconciliation');
}
export const verifyRazorpayPayment=async(req,res,next)=>{
  try{
    const key=checkoutKey(req);
    const order=await Order.findOne({checkoutKey:key}).select('+guestTokenHash');
    const {razorpayOrderId,razorpayPaymentId,razorpaySignature}=req.body;
    if(!order || !owner(req,order,key) || !razorpayOrderId || order.paymentResult?.razorpayOrderId!==razorpayOrderId || typeof razorpayPaymentId!=='string' || !same(crypto.createHmac('sha256',ENV.RAZORPAY_KEY_SECRET).update(razorpayOrderId+'|'+razorpayPaymentId).digest('hex'),razorpaySignature)) throw new ApiError(400,'Invalid payment verification');
    const saved=await captureOrder(order,razorpayPaymentId);
    await clearCustomerCart(req);
    res.json({success:true,data:safeOrder(saved)});
  }catch(e){next(e);}
};
export const paymentWebhook=async(req,res,next)=>{
  try{
    if(!ENV.RAZORPAY_WEBHOOK_SECRET || !Buffer.isBuffer(req.body) || !same(crypto.createHmac('sha256',ENV.RAZORPAY_WEBHOOK_SECRET).update(req.body).digest('hex'),req.get('x-razorpay-signature'))) throw new ApiError(401,'Invalid webhook signature');
    const event=JSON.parse(req.body.toString('utf8'));
    if(event.event==='payment.captured'){
      const payment=event.payload?.payment?.entity;
      const order=payment?.order_id && await Order.findOne({'paymentResult.razorpayOrderId':payment.order_id});
      if(!order) throw new ApiError(409,'Unknown provider order');
      await captureOrder(order,payment.id);
    }
    res.json({success:true});
  }catch(e){next(e);}
};

// @desc    Get logged in user's personal orders
// @route   GET /api/v1/orders/my-orders
// @access  Protected
export const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({
      $or: [
        { user: req.user._id },
      ]
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: orders.length,
      data: orders
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Track an order publicly by Order ID (e.g. MB-2026-62589) or AWB trackingNumber
// @route   GET /api/v1/orders/track/:orderId
// @access  Public
export const trackOrder = async (req, res, next) => {
  try {
    const rawQuery = String(req.params.orderId || '')
      .trim()
      .replace(/^#/, '');

    if (!rawQuery || rawQuery.length > 120) {
      return res.status(400).json({ success: false, message: 'Please provide an Order ID or Tracking AWB number.' });
    }

    const escaped = rawQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`^${escaped}$`, 'i');

    const order = await Order.findOne({
      $or: [
        { orderId: regex },
        { trackingNumber: regex }
      ]
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: `No order found matching "${rawQuery}". Check your Order ID (e.g. MB-2026-XXXXX) or AWB number.`
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        orderId: order.orderId,
        createdAt: order.createdAt,
        orderStatus: order.orderStatus || 'Confirmed',
        courierPartner: order.courierPartner || 'Blue Dart Express',
        trackingNumber: order.trackingNumber || '',
        shippedAt: order.shippedAt,
        deliveredAt: order.deliveredAt,
        // Public tracking intentionally excludes names, addresses, prices and items.
        orderItems: []

      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel customer's own order (Confirmed / Processing only)
// @route   PATCH /api/v1/orders/:id/cancel
// @access  Protected
export const cancelMyOrder = async (req, res, next) => {
  try {
    const rawId = req.params.id;
    const isMongoId = mongoose.Types.ObjectId.isValid(rawId) && /^[0-9a-fA-F]{24}$/.test(String(rawId));
    const order = isMongoId
      ? await Order.findById(rawId)
      : await Order.findOne({ orderId: rawId });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const ownsById = order.user && String(order.user) === String(req.user._id);
    const ownsByEmail = false;
    const isAdminUser = req.user.role === 'admin';

    if (!ownsById && !ownsByEmail && !isAdminUser) {
      return res.status(403).json({ success: false, message: 'You are not authorized to cancel this order' });
    }

    if (order.orderStatus === 'Shipped' || order.orderStatus === 'Delivered') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel order because it is already ${order.orderStatus}.`
      });
    }

    if (order.orderStatus === 'Cancelled') {
      return res.status(200).json({ success: true, data: order, message: 'Order is already cancelled' });
    }

    if (order.isPaid || order.paymentMethod !== 'COD') throw new ApiError(409,'Contact support for payment reconciliation and refund');
    const session=await mongoose.startSession();
    try { await session.withTransaction(async()=>{
      const cancelled=await Order.findOneAndUpdate({_id:order._id,orderStatus:{$in:['Confirmed','Processing']},isPaid:false},{$set:{orderStatus:'Cancelled',stockReserved:false}},{session});
      if(!cancelled) throw new ApiError(409,'Order status changed');
      if(cancelled.stockReserved) await restoreStock(cancelled.orderItems, session);
    }); } finally {await session.endSession();}
    order.orderStatus='Cancelled';
    order.stockReserved=false;

    return res.status(200).json({
      success: true,
      data: order,
      message: `Order ${order.orderId} cancelled successfully`
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all orders (Admin or current user)
// @route   GET /api/v1/orders
// @access  Public / Authenticated
export const getAllOrders = async (req, res, next) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      count: orders.length,
      data: orders
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get admin dashboard analytics & stats
// @route   GET /api/v1/orders/admin/stats
// @access  Admin
export const getAdminDashboardStats = async (req, res, next) => {
  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    // 1. Overall revenue & order stats
    const overallStats = await Order.aggregate([
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: { $cond: [{ $and: [{ $ne: ['$orderStatus', 'Cancelled'] }, { $eq: ['$isPaid',true] }] }, '$totalAmount', 0] } },
          totalOrders: { $sum: 1 },
          deliveredOrders: { $sum: { $cond: [{ $eq: ['$orderStatus', 'Delivered'] }, 1, 0] } },
          pendingOrders: { $sum: { $cond: [{ $in: ['$orderStatus', ['Confirmed', 'Processing']] }, 1, 0] } },
          shippedOrders: { $sum: { $cond: [{ $eq: ['$orderStatus', 'Shipped'] }, 1, 0] } },
          cancelledOrders: { $sum: { $cond: [{ $eq: ['$orderStatus', 'Cancelled'] }, 1, 0] } }
        }
      }
    ]);

    // 2. This month vs last month revenue
    const thisMonthRevenue = await Order.aggregate([
      { $match: { createdAt: { $gte: startOfThisMonth }, orderStatus: { $nin: ['Cancelled','Pending'] } } },
      { $group: { _id: null, revenue: { $sum: '$totalAmount' }, orders: { $sum: 1 } } }
    ]);
    const lastMonthRevenue = await Order.aggregate([
      { $match: { createdAt: { $gte: startOfLastMonth, $lte: endOfLastMonth }, orderStatus: { $nin: ['Cancelled','Pending'] } } },
      { $group: { _id: null, revenue: { $sum: '$totalAmount' }, orders: { $sum: 1 } } }
    ]);

    // 3. Payment split
    const paymentSplit = await Order.aggregate([
      { $match: { orderStatus: { $nin: ['Cancelled','Pending'] } } },
      {
        $group: {
          _id: '$paymentMethod',
          count: { $sum: 1 },
          revenue: { $sum: '$totalAmount' }
        }
      }
    ]);

    // 4. Daily sales for last 30 days
    const dailySales = await Order.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysAgo }, orderStatus: { $nin: ['Cancelled','Pending'] } } },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
            day: { $dayOfMonth: '$createdAt' }
          },
          revenue: { $sum: '$totalAmount' },
          orders: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
    ]);

    // 5. Top products by revenue (from orderItems)
    const topProducts = await Order.aggregate([
      { $match: { orderStatus: { $nin: ['Cancelled','Pending'] } } },
      { $unwind: '$orderItems' },
      {
        $group: {
          _id: { name: '$orderItems.name', productId: '$orderItems.productId' },
          unitsSold: { $sum: '$orderItems.quantity' },
          revenue: { $sum: { $multiply: ['$orderItems.price', '$orderItems.quantity'] } }
        }
      },
      { $sort: { revenue: -1 } },
      { $limit: 10 }
    ]);

    // 6. Top brands by revenue
    const topBrands = await Order.aggregate([
      { $match: { orderStatus: { $nin: ['Cancelled','Pending'] } } },
      { $unwind: '$orderItems' },
      {
        $lookup: {
          from: 'products',
          let: { pId: '$orderItems.productId' },
          pipeline: [
            { $match: { $expr: { $or: [
              { $eq: ['$id', '$$pId'] },
              { $eq: [{ $toString: '$_id' }, '$$pId'] }
            ] } } },
            { $project: { brand: 1 } }
          ],
          as: 'productInfo'
        }
      },
      { $addFields: { brand: { $ifNull: [{ $arrayElemAt: ['$productInfo.brand', 0] }, 'Unknown'] } } },
      {
        $group: {
          _id: '$brand',
          unitsSold: { $sum: '$orderItems.quantity' },
          revenue: { $sum: { $multiply: ['$orderItems.price', '$orderItems.quantity'] } }
        }
      },
      { $sort: { revenue: -1 } },
      { $limit: 8 }
    ]);

    const stats = overallStats[0] || { totalRevenue: 0, totalOrders: 0, deliveredOrders: 0, pendingOrders: 0, shippedOrders: 0, cancelledOrders: 0 };
    const thisMonth = thisMonthRevenue[0] || { revenue: 0, orders: 0 };
    const lastMonth = lastMonthRevenue[0] || { revenue: 0, orders: 0 };
    const aov = stats.totalOrders > 0 ? Math.round(stats.totalRevenue / stats.totalOrders) : 0;

    return res.status(200).json({
      success: true,
      data: {
        totalRevenue: stats.totalRevenue,
        totalOrders: stats.totalOrders,
        deliveredOrders: stats.deliveredOrders,
        pendingOrders: stats.pendingOrders,
        shippedOrders: stats.shippedOrders,
        cancelledOrders: stats.cancelledOrders,
        aov,
        thisMonthRevenue: thisMonth.revenue,
        thisMonthOrders: thisMonth.orders,
        lastMonthRevenue: lastMonth.revenue,
        lastMonthOrders: lastMonth.orders,
        revenueGrowth: lastMonth.revenue > 0 ? Math.round(((thisMonth.revenue - lastMonth.revenue) / lastMonth.revenue) * 100) : null,
        paymentSplit,
        dailySales: dailySales.map((d) => ({
          date: `${d._id.year}-${String(d._id.month).padStart(2, '0')}-${String(d._id.day).padStart(2, '0')}`,
          revenue: d.revenue,
          orders: d.orders
        })),
        topProducts: topProducts.map((p) => ({
          name: p._id.name,
          productId: p._id.productId,
          unitsSold: p.unitsSold,
          revenue: p.revenue
        })),
        topBrands: topBrands.map((b) => ({
          brand: b._id,
          unitsSold: b.unitsSold,
          revenue: b.revenue
        }))
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update order fulfillment status, courier partner & tracking number (Admin)
// @route   PATCH /api/v1/orders/:id/status
// @access  Admin
export const updateOrderStatusAndTracking = async (req, res, next) => {
  try {
    const { orderStatus, courierPartner, trackingNumber } = req.body;
    const rawId = req.params.id;
    const isMongoId = mongoose.Types.ObjectId.isValid(rawId) && /^[0-9a-fA-F]{24}$/.test(String(rawId));
    const order = isMongoId
      ? await Order.findById(rawId)
      : await Order.findOne({ orderId: rawId });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const originalStatus=order.orderStatus;
    for(const value of [courierPartner,trackingNumber]) if(value!==undefined && (typeof value!=='string'||value.length>120)) throw new ApiError(400,'Invalid tracking information');
    if (orderStatus) {
      if (orderStatus!==order.orderStatus && (!( {Confirmed:['Processing','Shipped'],Processing:['Shipped'],Shipped:['Delivered']}[order.orderStatus] || []).includes(orderStatus) || (!order.isPaid && order.paymentMethod !== 'COD'))) throw new ApiError(409,'Use the appropriate reconciliation or cancellation workflow');
      order.orderStatus = orderStatus;
      if (orderStatus === 'Shipped' && !order.shippedAt) {
        order.shippedAt = new Date();
      }
      if (orderStatus === 'Delivered') {
        if (!order.deliveredAt) order.deliveredAt = new Date();
        order.isPaid = true;
        if (!order.paidAt) order.paidAt = new Date();
      }
    }

    if (courierPartner !== undefined) {
      order.courierPartner = courierPartner;
    }
    if (trackingNumber !== undefined) {
      order.trackingNumber = trackingNumber;
    }

    const changed = {};
    for(const field of ['orderStatus','shippedAt','deliveredAt','isPaid','paidAt','courierPartner','trackingNumber']) if(order.isModified(field)) changed[field]=order[field];
    const updated = await Order.findOneAndUpdate({_id:order._id,orderStatus:originalStatus},{$set:changed},{new:true,runValidators:true});
    if(!updated) throw new ApiError(409,'Order status changed; refresh before updating');

    return res.status(200).json({
      success: true,
      data: updated,
      message: 'Order status & tracking updated successfully'
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reconcile stale pending Razorpay orders (Admin)
// @route   POST /api/v1/orders/admin/reconcile
// @access  Admin
export const reconcileStaleOrders = async (req, res, next) => {
  try {
    const rawTtl = req.body?.ttlMinutes;
    const ttlMinutes = rawTtl !== undefined ? Math.max(5, Math.min(1440, Number(rawTtl) || 30)) : ENV.PENDING_ORDER_TTL_MINUTES;
    const summary = await reconcilePendingOrders({ ttlMinutes });
    return res.status(200).json({
      success: true,
      data: summary,
      message: 'Pending order reconciliation completed'
    });
  } catch (error) {
    next(error);
  }
};

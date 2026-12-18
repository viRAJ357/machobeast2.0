import mongoose from 'mongoose';
import { Product } from '../models/product.model.js';
import { ApiError } from './apiError.js';
import { calculateQuote } from './pricing.js';

export function normalizeAddress(address) {
  const fields = ['fullName','phone','address','city','state','pincode'];
  if (!address || typeof address !== 'object') throw new ApiError(400,'Delivery address required');
  const clean = Object.fromEntries(fields.map(k => [k, typeof address[k] === 'string' ? address[k].trim() : '']));
  if (fields.some(k => !clean[k] || clean[k].length > 250) || !/^[6-9]\d{9}$/.test(clean.phone) || !/^\d{6}$/.test(clean.pincode)) throw new ApiError(400,'Provide a valid Indian delivery address, phone and PIN');
  return clean;
}
export async function buildQuote(body, session) {
  const { items, couponCode = '', deliverySpeed = 'express' } = body;
  if (!Array.isArray(items) || items.length < 1 || items.length > 50 || !['express','priority'].includes(deliverySpeed) || typeof couponCode !== 'string' || couponCode.length > 30) throw new ApiError(400,'Invalid cart or shipping selection');
  const orderItems = [], quantities = new Map();
  for (const item of items) {
    const rawId = item?.id || item?.productId || item?._id;
    if (typeof rawId !== 'string' || rawId.length > 100 || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10) throw new ApiError(400,'Invalid product or quantity (1–10)');
    const clauses = [{ id: rawId }];
    if (mongoose.isValidObjectId(rawId)) clauses.push({ _id: rawId });
    const product = await Product.findOne({ $or: clauses, isActive: { $ne: false }, inStock: { $ne: false } }).session(session || null);
    if (!product) throw new ApiError(409,'Product unavailable. Refresh your cart.');
    const key = String(product._id);
    quantities.set(key, (quantities.get(key) || 0) + item.quantity);
    if (quantities.get(key) > 10 || quantities.get(key) > product.stockQuantity) throw new ApiError(409,'Requested quantity unavailable');
    const variants = product.variants || [];
    const selected = variants.find(v => `${v.weight}, ${v.flavor}` === item.variant);
    if (variants.length && !selected) throw new ApiError(409,'Product variant changed. Refresh your cart.');
    const price = selected?.price ?? product.price;
    if (!Number.isFinite(price) || price <= 0) throw new ApiError(409,'Invalid catalog price');
    orderItems.push({ product: product._id, productId: product.id || key, name: product.name, image: product.image, price, quantity: item.quantity, variant: selected ? `${selected.weight}, ${selected.flavor}` : '' });
  }
  const quote = calculateQuote(orderItems, couponCode, deliverySpeed);
  if (couponCode && !quote.couponCode) throw new ApiError(400,'Coupon unavailable for this cart');
  return { ...quote, orderItems };
}
export async function reserveStock(orderItems, session) {
  for (const item of orderItems) {
    const updated = await Product.updateOne({ _id: item.product, isActive: { $ne: false }, stockQuantity: { $gte: item.quantity } }, { $inc: { stockQuantity: -item.quantity } }, { session });
    if (updated.modifiedCount !== 1) throw new ApiError(409,'Stock changed, please refresh your cart');
  }
}

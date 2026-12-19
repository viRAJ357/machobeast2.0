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
export function parseVariantLabel(variant) {
  if (typeof variant === 'string') {
    const idx = variant.indexOf(', ');
    if (idx > 0) return { weight: variant.slice(0, idx), flavor: variant.slice(idx + 2) };
  } else if (variant && typeof variant === 'object' && variant.weight && variant.flavor) {
    return { weight: String(variant.weight), flavor: String(variant.flavor) };
  }
  return null;
}

export async function buildQuote(body, session) {
  const { items, couponCode = '', deliverySpeed = 'express' } = body;
  if (!Array.isArray(items) || items.length < 1 || items.length > 50 || !['express','priority'].includes(deliverySpeed) || typeof couponCode !== 'string' || couponCode.length > 30) throw new ApiError(400,'Invalid cart or shipping selection');
  const orderItems = [], quantities = new Map(), variantQuantities = new Map();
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
    const variantStockTracked = Boolean(selected && Number.isInteger(selected.stockQuantity));
    if (variantStockTracked) {
      const vKey = `${key}::${selected.weight}::${selected.flavor}`;
      variantQuantities.set(vKey, (variantQuantities.get(vKey) || 0) + item.quantity);
      if (variantQuantities.get(vKey) > selected.stockQuantity) throw new ApiError(409,'Requested variant quantity unavailable');
    }
    const price = selected?.price ?? product.price;
    if (!Number.isFinite(price) || price <= 0) throw new ApiError(409,'Invalid catalog price');
    orderItems.push({
      product: product._id,
      productId: product.id || key,
      name: product.name,
      image: product.image,
      price,
      quantity: item.quantity,
      variant: selected ? `${selected.weight}, ${selected.flavor}` : '',
      ...(variantStockTracked ? { variantStockTracked: true, variantWeight: selected.weight, variantFlavor: selected.flavor } : {}),
    });
  }
  const quote = calculateQuote(orderItems, couponCode, deliverySpeed);
  if (couponCode && !quote.couponCode) throw new ApiError(400,'Coupon unavailable for this cart');
  return { ...quote, orderItems };
}

export async function reserveStock(orderItems, session) {
  for (const item of orderItems) {
    const updated = item.variantStockTracked
      ? await Product.updateOne(
          {
            _id: item.product,
            isActive: { $ne: false },
            stockQuantity: { $gte: item.quantity },
            variants: {
              $elemMatch: {
                weight: item.variantWeight,
                flavor: item.variantFlavor,
                stockQuantity: { $gte: item.quantity },
              },
            },
          },
          {
            $inc: {
              stockQuantity: -item.quantity,
              'variants.$[v].stockQuantity': -item.quantity,
            },
          },
          {
            session,
            arrayFilters: [
              {
                'v.weight': item.variantWeight,
                'v.flavor': item.variantFlavor,
                'v.stockQuantity': { $gte: item.quantity },
              },
            ],
          }
        )
      : await Product.updateOne(
          { _id: item.product, isActive: { $ne: false }, stockQuantity: { $gte: item.quantity } },
          { $inc: { stockQuantity: -item.quantity } },
          { session }
        );
    if (updated.modifiedCount !== 1) throw new ApiError(409,'Stock changed, please refresh your cart');
  }
}

export async function restoreStock(orderItems, session, ProductModel = Product) {
  for (const item of orderItems) {
    if (!item.product) continue;
    await ProductModel.updateOne(
      { _id: item.product },
      { $inc: { stockQuantity: item.quantity } },
      { session }
    );
    const parsed = parseVariantLabel(item.variant);
    if (parsed) {
      await ProductModel.updateOne(
        { _id: item.product },
        { $inc: { 'variants.$[v].stockQuantity': item.quantity } },
        {
          session,
          arrayFilters: [
            {
              'v.weight': parsed.weight,
              'v.flavor': parsed.flavor,
              'v.stockQuantity': { $type: 'number' },
            },
          ],
        }
      );
    }
  }
}

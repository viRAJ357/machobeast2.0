export const FREE_DELIVERY_THRESHOLD = 999;
export const STANDARD_DELIVERY_FEE = 70;
export const AVAILABLE_COUPONS = [
  { code: 'MACHOBEAST5', discountPercent: 5, minOrder: 0, description: '5% off eligible orders' },
  { code: 'BEAST10', discountPercent: 10, minOrder: 1999, description: '10% off orders of ₹1,999 or more' },
  { code: 'FIRSTBUY', flatDiscount: 150, minOrder: 999, description: '₹150 off orders of ₹999 or more' }
];
export function calculateQuote(items, couponCode = '', speed = 'express') {
  const subtotalPaise = items.reduce((sum, i) => sum + Math.round(Number(i.price) * 100) * i.quantity, 0);
  if (!Number.isSafeInteger(subtotalPaise) || subtotalPaise < 0) throw new Error('Invalid subtotal');
  const coupon = AVAILABLE_COUPONS.find(c => c.code === String(couponCode).trim().toUpperCase());
  const valid = coupon && subtotalPaise >= coupon.minOrder * 100;
  const discountPaise = valid ? Math.min(subtotalPaise, coupon.flatDiscount ? coupon.flatDiscount * 100 : Math.round(subtotalPaise * coupon.discountPercent / 100)) : 0;
  const shippingPaise = subtotalPaise === 0 ? 0 : (subtotalPaise >= FREE_DELIVERY_THRESHOLD * 100 ? 0 : STANDARD_DELIVERY_FEE * 100) + (speed === 'priority' ? 4900 : 0);
  return { itemsPrice: subtotalPaise / 100, discountPrice: discountPaise / 100, shippingPrice: shippingPaise / 100, totalAmount: (subtotalPaise - discountPaise + shippingPaise) / 100, amountPaise: subtotalPaise - discountPaise + shippingPaise, couponCode: valid ? coupon.code : '' };
}

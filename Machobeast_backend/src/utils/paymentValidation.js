import { ApiError } from './apiError.js';
export function assertCapturedPayment(order,payment){
  if(!payment||typeof payment.id!=='string'||payment.order_id!==order.paymentResult?.razorpayOrderId||payment.amount!==Math.round(order.totalAmount*100)||payment.currency!=='INR'||payment.status!=='captured')throw new ApiError(409,'Payment not captured or does not match order');
}

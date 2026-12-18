import mongoose from 'mongoose';
import { Order } from '../models/order.model.js';
import { ENV } from '../config/env.js';
if(!process.env.MONGODB_URI||process.env.ALLOW_READONLY_RECONCILIATION!=='true')throw Error('Explicit database URI and ALLOW_READONLY_RECONCILIATION=true required');
try{
  await mongoose.connect(ENV.MONGODB_URI,{autoIndex:false,serverSelectionTimeoutMS:5000});
  const olderThan=new Date(Date.now()-30*60*1000);
  const records=await Order.find({paymentMethod:'Razorpay',orderStatus:'Pending',createdAt:{$lt:olderThan}}).select('orderId paymentResult.razorpayOrderId paymentResult.status totalAmount stockReserved createdAt').limit(1000).lean();
  // No customer identities, checkout tokens, provider secrets or mutation.
  console.log(JSON.stringify({generatedAt:new Date().toISOString(),count:records.length,possiblyTruncated:records.length===1000,records},null,2));
}finally{await mongoose.disconnect();}

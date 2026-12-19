import mongoose from 'mongoose';
import { ENV } from '../config/env.js';
import { reconcilePendingOrders } from '../utils/reconcileOrders.js';

if (!process.env.MONGODB_URI || process.env.ALLOW_RECONCILIATION !== 'true') {
  throw new Error('Explicit MONGODB_URI and ALLOW_RECONCILIATION=true required');
}

try {
  await mongoose.connect(ENV.MONGODB_URI, { autoIndex: false, serverSelectionTimeoutMS: 5000 });
  const summary = await reconcilePendingOrders();
  console.log(JSON.stringify({ ranAt: new Date().toISOString(), ...summary }, null, 2));
} finally {
  await mongoose.disconnect();
}

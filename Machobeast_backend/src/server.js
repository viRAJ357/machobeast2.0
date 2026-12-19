import express from 'express';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { paymentWebhook } from './controllers/order.controller.js';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { ENV } from './config/env.js';
import { observeRequest,monitoringSnapshot,isMonitoringAuthorized } from './utils/monitoring.js';
import { reconcilePendingOrders } from './utils/reconcileOrders.js';
import { Order } from './models/order.model.js';
import { Product } from './models/product.model.js';
import { User } from './models/user.model.js';
import { Cart } from './models/cart.model.js';
import { connectDB } from './config/db.js';
import passport from './config/passport.js';
import authRoutes from './routes/auth.routes.js';
import productRoutes from './routes/product.routes.js';
import orderRoutes from './routes/order.routes.js';
import cartRoutes from './routes/cart.routes.js';
import { notFound, errorHandler } from './middlewares/error.middleware.js';

const app = express();

// Trust reverse proxy headers (Render / Vercel / Nginx) so secure cookies & OAuth HTTPS work in production
const proxyHops=Number(process.env.TRUST_PROXY_HOPS ?? (ENV.NODE_ENV==='production'?1:0));
if(!Number.isInteger(proxyHops)||proxyHops<0||proxyHops>5) throw Error('Invalid TRUST_PROXY_HOPS');
app.set('trust proxy', proxyHops || false);

// Middleware configuration
app.disable('x-powered-by');
app.use(observeRequest);
app.use((req,res,next)=>{
  res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Cache-Control':'no-store','X-Request-Id':crypto.randomUUID()});
  if(ENV.NODE_ENV==='production') {
    res.set('Strict-Transport-Security','max-age=15552000');
    const start=performance.now();
    res.once('finish',()=>console.log(JSON.stringify({event:'http_request',requestId:res.getHeader('X-Request-Id'),method:req.method,status:res.statusCode,durationMs:Math.round(performance.now()-start)})));
  }
  next();
});
app.post('/api/v1/orders/webhook',express.raw({type:'application/json',limit:'128kb'}),paymentWebhook);
app.use(express.json({ limit: '512kb' }));
app.use(express.urlencoded({ extended: true, limit: '512kb' }));
app.use(cookieParser());
app.use(passport.initialize());


app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, postman)
      if (!origin) return callback(null, true);
      const allowed = [ENV.CLIENT_URL, ...(process.env.CORS_ORIGINS || '').split(',')].filter(Boolean).map(s=>s.trim().replace(/\/$/,''));
      return callback(null,allowed.includes(origin));

    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
  })
);

// Bound per-process rate limits; use shared gateway limits when scaling.
const buckets=new Map();
app.use('/api/v1',(req,res,next)=>{
  const now=Date.now(), key=req.ip, old=buckets.get(key);
  if(!old || old.until<now) buckets.set(key,{count:1,until:now+60000});
  else if(++old.count>180) return res.status(429).json({success:false,message:'Too many requests'});
  if(buckets.size>10000) for(const [k,v] of buckets) if(v.until<now) buckets.delete(k);
  if(buckets.size>20000) return res.status(503).json({success:false,message:'Busy, retry later'});
  const origin=req.get('origin');
  if(!['GET','HEAD','OPTIONS'].includes(req.method) && origin && ![ENV.CLIENT_URL,...(process.env.CORS_ORIGINS||'').split(',')].map(x=>x.trim().replace(/\/$/,'')).includes(origin)) return res.status(403).json({success:false,message:'Origin not allowed'});
  next();
});
let initialized=false;
app.get('/api/v1/ready',async(_req,res)=>{
  try {
    if(!initialized||mongoose.connection.readyState!==1) return res.status(503).json({ready:false});
    await mongoose.connection.db.command({ping:1},{timeoutMS:2000});
    res.json({ready:true});
  } catch {res.status(503).json({ready:false});}
});
app.get('/api/v1/ops/metrics',async(req,res)=>{
  if(!isMonitoringAuthorized(req.get('authorization'),process.env.MONITORING_TOKEN)) return res.status(404).json({success:false});
  try {
    const stalePendingOrders=await Order.countDocuments({paymentMethod:'Razorpay',orderStatus:'Pending',createdAt:{$lt:new Date(Date.now()-30*60*1000)}}).maxTimeMS(2000);
    res.json({...monitoringSnapshot(),stalePendingOrders});
  }catch {res.status(503).json({success:false});}
});
// Health check endpoint
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'MachoBeast API is running'
  });
});

// Mount Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/products', productRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/cart', cartRoutes);

// Error Handling Middlewares
app.use(notFound);
app.use(errorHandler);

const PORT = ENV.PORT;

// Start HTTP Server & Connect Database
const server = app.listen(PORT, () => {
  console.log(`[MachoBeast Backend] Server running in ${ENV.NODE_ENV} mode on port ${PORT}`);
  connectDB().then(async()=>{
    await Promise.all([Order.init(),Product.init(),User.init(),Cart.init()]);
    initialized=true;
    if (ENV.ENABLE_RECONCILE_WORKER) {
      const runReconcile = () => reconcilePendingOrders().catch((err) => {
        console.error('[MachoBeast Reconcile Warning]', err?.message || 'Reconciliation error');
      });
      setInterval(runReconcile, ENV.RECONCILE_INTERVAL_MS).unref();
    }
  }).catch((err) => {
    console.error('[MachoBeast DB Warning] Database or index initialization failed');
    if(ENV.NODE_ENV==='production') process.exit(1);
  });
});
server.requestTimeout = 30_000;
server.headersTimeout = 35_000;
server.keepAliveTimeout = 65_000;

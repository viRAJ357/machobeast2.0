import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateQuote } from '../src/utils/pricing.js';
import { normalizeAddress,buildQuote,reserveStock } from '../src/utils/checkout.js';
import { Product } from '../src/models/product.model.js';
import { User } from '../src/models/user.model.js';
import { verifyEmailOtp } from '../src/controllers/auth.controller.js';
import { calculateQuote as clientQuote } from '../../Machobeast_frontend/src/utils/pricing.js';
const items=(price,quantity=1)=>[{price,quantity}];
test('reproduces ₹499 cart → ₹569 checkout',()=>assert.equal(calculateQuote(items(499)).totalAmount,569));
test('free shipping at threshold and priority surcharge',()=>{
  assert.equal(calculateQuote(items(999)).shippingPrice,0);
  assert.equal(calculateQuote(items(499),'','priority').shippingPrice,119);
});
test('coupon thresholds; client/server parity',()=>{
  for(const price of [499,998,999,1998,1999,2999]) for(const code of ['','MACHOBEAST5','BEAST10','FIRSTBUY','BAD']) for(const speed of ['express','priority']) assert.deepEqual(calculateQuote(items(price),code,speed),clientQuote(items(price),code,speed));
  assert.equal(calculateQuote(items(998),'FIRSTBUY').discountPrice,0);
  assert.equal(calculateQuote(items(999),'FIRSTBUY').discountPrice,150);
});
test('integer paise calculations',()=>assert.equal(calculateQuote(items(100.09,3)).amountPaise,37027));
test('reject invalid Indian shipping address',()=>assert.throws(()=>normalizeAddress({phone:'0000000000'})));
test('accept normalized address',()=>assert.equal(normalizeAddress({fullName:' Test User ',phone:'9876543210',address:'Example Street',city:'Ranchi',state:'Jharkhand',pincode:'834001'}).fullName,'Test User'));
test('server ignores forged price and checks stock, variant, quantity and coupon',async t=>{
  t.mock.method(Product,'findOne',()=>({session:async()=>({_id:'p1',id:'sku',name:'Example',image:'img',price:499,stockQuantity:2,variants:[{weight:'1 kg',flavor:'Regular',price:499}]})}));
  const payload={items:[{id:'sku',variant:'1 kg, Regular',quantity:1,price:1}]};
  assert.equal((await buildQuote(payload)).totalAmount,569);
  await assert.rejects(buildQuote({...payload,items:[{...payload.items[0],quantity:3}]}),/quantity unavailable/i);
  await assert.rejects(buildQuote({...payload,items:[{...payload.items[0],variant:'fake'}]}),/variant changed/i);
  await assert.rejects(buildQuote({...payload,couponCode:'BAD'}),/coupon unavailable/i);
});
test('stock race fails closed',async t=>{
  t.mock.method(Product,'updateOne',async()=>({modifiedCount:0}));
  await assert.rejects(reserveStock([{product:'p1',quantity:1}],null),/Stock changed/);
});
test('verified-account OTP replay never issues JWT',async t=>{
  t.mock.method(User,'findOne',()=>({select:async()=>({isVerified:true})}));
  let error;
  await verifyEmailOtp({body:{email:'test@example.com',otp:'123456'}},{cookie(){assert.fail('unexpected token')},status(){assert.fail('unexpected success')}},e=>{error=e});
  assert.equal(error.statusCode,400);
});
import { isMonitoringAuthorized } from '../src/utils/monitoring.js';
import {getClientIp} from '../src/middlewares/ipGuard.middleware.js';
test('private metrics reject missing and short tokens',()=>{
  const secret='x'.repeat(48);
  assert.equal(isMonitoringAuthorized('Bearer '+secret,secret),true);
  assert.equal(isMonitoringAuthorized('Bearer bad',secret),false);
  assert.equal(isMonitoringAuthorized('Bearer short','short'),false);
});
test('ignore spoofed forwarding headers at authentication limiter',()=>{
  assert.equal(getClientIp({ip:'127.0.0.1',headers:{'x-forwarded-for':'8.8.8.8','cf-connecting-ip':'8.8.8.8'}}),'127.0.0.1');
});
import { assertCapturedPayment } from '../src/utils/paymentValidation.js';
test('provider capture rejects wrong amount, currency, order, and uncaptured payment',()=>{
  const order={totalAmount:569,paymentResult:{razorpayOrderId:'order_local'}};
  const valid={id:'pay_local',order_id:'order_local',amount:56900,currency:'INR',status:'captured'};
  assert.doesNotThrow(()=>assertCapturedPayment(order,valid));
  for(const patch of [{amount:1},{currency:'USD'},{order_id:'wrong'},{status:'authorized'},{id:null}])assert.throws(()=>assertCapturedPayment(order,{...valid,...patch}),/does not match/);
});

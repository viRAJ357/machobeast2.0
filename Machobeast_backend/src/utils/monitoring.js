import crypto from 'node:crypto';
const limits=[50,100,250,500,1000,2500,5000];
const counts={requests:0,errors:0,rateLimited:0,totalDurationMs:0,latencyBuckets:Object.fromEntries(limits.map(x=>[x,0])),above5000:0};
export function observeRequest(req,res,next){
  const start=performance.now();
  res.once('finish',()=>{
    const elapsed=performance.now()-start;
    counts.requests++;counts.totalDurationMs+=elapsed;
    if(res.statusCode>=500)counts.errors++;
    if(res.statusCode===429)counts.rateLimited++;
    const bucket=limits.find(x=>elapsed<=x);
    if(bucket)counts.latencyBuckets[bucket]++;else counts.above5000++;
  });
  next();
}
export function monitoringSnapshot(){
  return {...counts,latencyBuckets:{...counts.latencyBuckets},uptimeSeconds:Math.floor(process.uptime()),meanDurationMs:counts.requests?Math.round(counts.totalDurationMs/counts.requests):0};
}
export function isMonitoringAuthorized(header,secret){
  if(typeof secret!=='string'||secret.length<32||typeof header!=='string')return false;
  const supplied=crypto.createHash('sha256').update(header).digest();
  const expected=crypto.createHash('sha256').update('Bearer '+secret).digest();
  return crypto.timingSafeEqual(supplied,expected);
}

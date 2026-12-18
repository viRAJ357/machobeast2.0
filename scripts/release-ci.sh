#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../Machobeast_backend"
name="machobeast-ci-$RANDOM-$$"
api_pid=''
cleanup(){
  if [[ -n "$api_pid" ]]; then kill "$api_pid" 2>/dev/null || true; fi
  docker rm -f "$name" >/dev/null 2>&1 || true
}
trap cleanup EXIT
docker run --rm -d --name "$name" -p 127.0.0.1:27017:27017 mongo:7 --replSet rs0 --bind_ip_all >/dev/null
for i in $(seq 1 60); do
  if docker exec "$name" mongosh --quiet --eval 'db.adminCommand({ping:1}).ok' >/dev/null 2>&1; then break; fi
  sleep 1
done
docker exec "$name" mongosh --quiet --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27017"}]})'
export NODE_ENV=development MONGODB_URI='mongodb://127.0.0.1:27017/machobeast_release_test?replicaSet=rs0' PORT=5011 TEST_API_BASE=http://127.0.0.1:5011/api/v1 CLIENT_URL=http://localhost:5173 SERVER_URL=http://localhost:5011
for key in JWT_SECRET MONITORING_TOKEN SEED_ADMIN_PASSWORD RAZORPAY_WEBHOOK_SECRET; do
  export "$key=$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")"
done
unset RAZORPAY_KEY_ID RAZORPAY_KEY_SECRET
npm run seed
node src/server.js > /tmp/machobeast-ci-api.log 2>&1 & api_pid=$!
for i in $(seq 1 60); do
  if curl -fs http://127.0.0.1:5011/api/v1/ready >/dev/null; then break; fi
  sleep 1
done
node src/scripts/releaseSmoke.mjs

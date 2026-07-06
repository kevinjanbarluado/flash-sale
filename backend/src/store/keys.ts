/**
 * Atomic purchase Lua script for Redis.
 * Returns: [status, reference?]
 * status: 1=success, 0=sold_out, -1=already_purchased, -2=not_active
 */
export const PURCHASE_SCRIPT = `
local inventory_key = KEYS[1]
local users_key = KEYS[2]
local order_seq_key = KEYS[3]
local user_id = ARGV[1]
local now_ms = tonumber(ARGV[2])
local start_ms = tonumber(ARGV[3])
local end_ms = tonumber(ARGV[4])

if now_ms < start_ms then
  return {-2, 'sale_not_started'}
end

if now_ms > end_ms then
  return {-2, 'sale_ended'}
end

if redis.call('SISMEMBER', users_key, user_id) == 1 then
  return {-1, 'already_purchased'}
end

local remaining = tonumber(redis.call('GET', inventory_key) or '0')
if remaining <= 0 then
  return {0, 'sold_out'}
end

local seq = redis.call('INCR', order_seq_key)
local reference = string.format('FS-%06d', seq)

redis.call('DECR', inventory_key)
redis.call('SADD', users_key, user_id)
redis.call('HSET', users_key .. ':orders', user_id, reference)
redis.call('HSET', users_key .. ':timestamps', user_id, ARGV[5])

return {1, reference}
`;

export const REDIS_KEYS = {
  inventory: 'flash-sale:inventory',
  users: 'flash-sale:purchased-users',
  orders: 'flash-sale:purchased-users:orders',
  timestamps: 'flash-sale:purchased-users:timestamps',
  orderSeq: 'flash-sale:order-seq',
} as const;

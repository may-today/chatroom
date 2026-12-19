/** Token bucket; `capacity` tokens max, refilled continuously at `perSecond`. */
export class TokenBucket {
  private tokens: number
  private updatedAt: number

  constructor(
    private readonly capacity: number,
    private readonly perSecond: number,
    now = Date.now(),
  ) {
    this.tokens = capacity
    this.updatedAt = now
  }

  tryTake(now = Date.now()): boolean {
    this.tokens = Math.min(this.capacity, this.tokens + ((now - this.updatedAt) / 1000) * this.perSecond)
    this.updatedAt = now
    if (this.tokens < 1) return false
    this.tokens -= 1
    return true
  }

  /** True once the bucket has refilled completely, i.e. it carries no state worth keeping. */
  isFull(now = Date.now()): boolean {
    return this.tokens + ((now - this.updatedAt) / 1000) * this.perSecond >= this.capacity
  }
}

/** Per-key buckets with opportunistic eviction of keys that have fully refilled. */
export class KeyedRateLimiter {
  private readonly buckets = new Map<string, TokenBucket>()

  constructor(
    private readonly capacity: number,
    private readonly perSecond: number,
  ) {}

  tryTake(key: string, now = Date.now()): boolean {
    let bucket = this.buckets.get(key)
    if (!bucket) {
      if (this.buckets.size >= 10_000) this.evictFull(now)
      bucket = new TokenBucket(this.capacity, this.perSecond, now)
      this.buckets.set(key, bucket)
    }
    return bucket.tryTake(now)
  }

  private evictFull(now: number) {
    for (const [key, bucket] of this.buckets) {
      if (bucket.isFull(now)) this.buckets.delete(key)
    }
  }
}

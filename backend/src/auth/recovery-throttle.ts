import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

/** Small single-process limiter for the development mock; no proxy header trust. */
@Injectable()
export class RecoveryThrottle {
  private readonly buckets = new Map<string, { count: number; until: number }>();

  check(clientIp: string): void {
    const now = Date.now();
    for (const [key, bucket] of this.buckets) {
      if (bucket.until <= now) this.buckets.delete(key);
    }
    let bucket = this.buckets.get(clientIp);
    if (!bucket) {
      if (this.buckets.size >= 1000) this.deny();
      bucket = { count: 0, until: now + 10 * 60 * 1000 };
      this.buckets.set(clientIp, bucket);
    }
    if (bucket.count >= 10) this.deny();
    bucket.count++;
  }

  private deny(): never {
    throw new HttpException('Too many recovery requests. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
  }
}

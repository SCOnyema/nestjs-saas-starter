import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from '@upstash/redis';

@Injectable()
export class RedisService {
  private client: Redis;

  constructor(config: ConfigService) {
    this.client = new Redis({
      url: config.get<string>('redis.url') ?? '',
      token: config.get<string>('redis.token') ?? '',
    });
  }

  async get(key: string): Promise<string | null> {
    const value = await this.client.get<string>(key);
    return value ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    await this.client.set(key, value);
  }

  async setEx(key: string, ttlSeconds: number, value: string): Promise<void> {
    await this.client.setex(key, ttlSeconds, value);
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  async exists(key: string): Promise<boolean> {
    const result = await this.client.exists(key);
    return result === 1;
  }
}

import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface PaystackResponse<T = any> {
  status: boolean;
  message: string;
  data: T;
}

@Injectable()
export class PaystackService {
  private readonly baseUrl = 'https://api.paystack.co';
  private readonly secretKey: string;
  private readonly logger = new Logger(PaystackService.name);

  constructor(private config: ConfigService) {
    this.secretKey = config.get<string>('paystack.secretKey') ?? '';
  }

  private async request<T>(
    method: string,
    path: string,
    body?: Record<string, any>,
  ): Promise<PaystackResponse<T>> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const error = await response.text();
      this.logger.error(`Paystack error [${method} ${path}]: ${error}`);
      throw new InternalServerErrorException('Paystack request failed');
    }

    return response.json() as Promise<PaystackResponse<T>>;
  }

  async initializeTransaction(params: {
    email: string;
    amount: number;
    reference: string;
    metadata?: Record<string, any>;
    plan?: string;
    callback_url?: string;
  }) {
    return this.request<{
      authorization_url: string;
      access_code: string;
      reference: string;
    }>('POST', '/transaction/initialize', params);
  }

  async verifyTransaction(reference: string) {
    return this.request<{
      status: string;
      reference: string;
      amount: number;
      customer: { email: string; customer_code: string };
      subscription?: { subscription_code: string; email_token: string };
    }>('GET', `/transaction/verify/${reference}`);
  }

  async createCustomer(params: { email: string; first_name: string; last_name?: string }) {
    return this.request<{
      customer_code: string;
      email: string;
    }>('POST', '/customer', params);
  }

  async listSubscriptions(customerCode: string) {
    return this.request<any[]>('GET', `/subscription?customer=${customerCode}`);
  }

  async cancelSubscription(params: { code: string; token: string }) {
    return this.request('POST', '/subscription/disable', params);
  }
}

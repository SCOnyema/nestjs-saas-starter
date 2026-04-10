import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaystackService } from './paystack.service';
import { ConfigService } from '@nestjs/config';
import { InvoiceStatus, PlanInterval, SubscriptionStatus } from '@prisma/client';
import * as crypto from 'crypto';

@Injectable()
export class BillingService {
  constructor(
    private prisma: PrismaService,
    private paystack: PaystackService,
    private config: ConfigService,
  ) {}

  async initializePayment(params: {
    tenantId: string;
    planId: string;
    interval: PlanInterval;
    userEmail: string;
    userName: string;
  }) {
    const plan = await this.prisma.plan.findUnique({
      where: { id: params.planId },
    });
    if (!plan) throw new NotFoundException('Plan not found');

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: params.tenantId },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    let customerCode = tenant.paystackCustomerCode;
    if (!customerCode) {
      const customer = await this.paystack.createCustomer({
        email: params.userEmail,
        first_name: params.userName,
      });
      customerCode = customer.data.customer_code;
      await this.prisma.tenant.update({
        where: { id: params.tenantId },
        data: { paystackCustomerCode: customerCode },
      });
    }

    const amount =
      params.interval === PlanInterval.YEARLY
        ? Number(plan.yearlyPrice)
        : Number(plan.monthlyPrice);

    const reference = `inv_${crypto.randomBytes(12).toString('hex')}`;

    const paystackPlanCode =
      params.interval === PlanInterval.YEARLY
        ? plan.paystackYearlyPlanCode
        : plan.paystackMonthlyPlanCode;

    const result = await this.paystack.initializeTransaction({
      email: params.userEmail,
      amount: amount * 100,
      reference,
      plan: paystackPlanCode ?? undefined,
      callback_url: `${this.config.get<string>('frontendUrl')}/billing/callback`,
      metadata: {
        tenantId: params.tenantId,
        planId: params.planId,
        interval: params.interval,
      },
    });

    await this.prisma.invoice.create({
      data: {
        tenantId: params.tenantId,
        amount: params.interval === PlanInterval.YEARLY ? plan.yearlyPrice : plan.monthlyPrice,
        currency: plan.currency,
        status: InvoiceStatus.PENDING,
        paystackReference: reference,
        paystackAccessCode: result.data.access_code,
        dueAt: new Date(),
      },
    });

    return {
      authorizationUrl: result.data.authorization_url,
      reference,
    };
  }

  async getSubscription(tenantId: string) {
    return this.prisma.subscription.findUnique({
      where: { tenantId },
      include: { plan: true },
    });
  }

  async getInvoices(tenantId: string) {
    return this.prisma.invoice.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async cancelSubscription(tenantId: string) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { tenantId },
    });
    if (!subscription) throw new NotFoundException('No active subscription');
    if (!subscription.paystackSubscriptionCode || !subscription.paystackEmailToken) {
      throw new BadRequestException('Subscription cannot be cancelled via API');
    }

    await this.paystack.cancelSubscription({
      code: subscription.paystackSubscriptionCode,
      token: subscription.paystackEmailToken,
    });

    await this.prisma.subscription.update({
      where: { tenantId },
      data: {
        status: SubscriptionStatus.CANCELLED,
        cancelledAt: new Date(),
      },
    });

    return { message: 'Subscription cancelled successfully' };
  }
}

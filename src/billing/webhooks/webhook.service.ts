import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { InvoiceStatus, PlanInterval, SubscriptionStatus } from '@prisma/client';
import * as crypto from 'crypto';

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  verifySignature(rawBody: Buffer, signature: string): void {
    const secret = this.config.get<string>('paystack.webhookSecret') ?? '';
    const expected = crypto
      .createHmac('sha512', secret)
      .update(rawBody)
      .digest('hex');

    if (expected !== signature) {
      throw new UnauthorizedException('Invalid webhook signature');
    }
  }

  async handleEvent(event: string, data: any): Promise<void> {
    this.logger.log(`Webhook received: ${event}`);

    switch (event) {
      case 'charge.success':
        await this.handleChargeSuccess(data);
        break;
      case 'subscription.create':
        await this.handleSubscriptionCreate(data);
        break;
      case 'subscription.disable':
        await this.handleSubscriptionDisable(data);
        break;
      case 'invoice.payment_failed':
        await this.handleInvoicePaymentFailed(data);
        break;
      default:
        this.logger.log(`Unhandled webhook event: ${event}`);
    }
  }

  private async handleChargeSuccess(data: any) {
    const reference = data.reference as string;

    const invoice = await this.prisma.invoice.findUnique({
      where: { paystackReference: reference },
    });
    if (!invoice) {
      this.logger.warn(`Invoice not found for reference: ${reference}`);
      return;
    }

    await this.prisma.invoice.update({
      where: { paystackReference: reference },
      data: {
        status: InvoiceStatus.PAID,
        paidAt: new Date(),
      },
    });

    this.logger.log(`Invoice ${reference} marked as paid`);
  }

  private async handleSubscriptionCreate(data: any) {
    const tenantId = data.metadata?.tenantId as string;
    const planId = data.metadata?.planId as string;
    const interval = (data.metadata?.interval as PlanInterval) ?? PlanInterval.MONTHLY;

    if (!tenantId || !planId) {
      this.logger.warn('subscription.create missing tenantId or planId in metadata');
      return;
    }

    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setMonth(
      periodEnd.getMonth() + (interval === PlanInterval.YEARLY ? 12 : 1),
    );

    await this.prisma.subscription.upsert({
      where: { tenantId },
      create: {
        tenantId,
        planId,
        status: SubscriptionStatus.ACTIVE,
        interval,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        paystackSubscriptionCode: data.subscription_code,
        paystackEmailToken: data.email_token,
      },
      update: {
        planId,
        status: SubscriptionStatus.ACTIVE,
        interval,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        paystackSubscriptionCode: data.subscription_code,
        paystackEmailToken: data.email_token,
        cancelledAt: null,
        endedAt: null,
      },
    });

    this.logger.log(`Subscription created/updated for tenant ${tenantId}`);
  }

  private async handleSubscriptionDisable(data: any) {
    const subscriptionCode = data.subscription_code as string;

    await this.prisma.subscription.updateMany({
      where: { paystackSubscriptionCode: subscriptionCode },
      data: {
        status: SubscriptionStatus.CANCELLED,
        cancelledAt: new Date(),
      },
    });

    this.logger.log(`Subscription ${subscriptionCode} cancelled`);
  }

  private async handleInvoicePaymentFailed(data: any) {
    const reference = data.reference as string;

    await this.prisma.invoice.updateMany({
      where: { paystackReference: reference },
      data: { status: InvoiceStatus.FAILED },
    });

    const subscriptionCode = data.subscription?.subscription_code as string;
    if (subscriptionCode) {
      await this.prisma.subscription.updateMany({
        where: { paystackSubscriptionCode: subscriptionCode },
        data: { status: SubscriptionStatus.PAST_DUE },
      });
    }

    this.logger.log(`Payment failed for reference: ${reference}`);
  }
}

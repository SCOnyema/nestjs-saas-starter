import { Module } from '@nestjs/common';
import { BillingService } from './billing.service';
import { BillingController } from './billing.controller';
import { PaystackService } from './paystack.service';
import { WebhookService } from './webhooks/webhook.service';
import { WebhookController } from './webhooks/webhook.controller';
import { TenantsModule } from '../tenants/tenants.module';
import { PlansModule } from '../plans/plans.module';

@Module({
  imports: [TenantsModule, PlansModule],
  controllers: [BillingController, WebhookController],
  providers: [BillingService, PaystackService, WebhookService],
})
export class BillingModule {}

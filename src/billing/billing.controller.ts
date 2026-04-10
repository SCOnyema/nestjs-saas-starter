import { Body, Controller, Delete, Get, Post } from '@nestjs/common';
import { MemberRole, PlanInterval } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { BillingService } from './billing.service';

@Controller('billing')
export class BillingController {
  constructor(private billingService: BillingService) {}

  @Post('initialize')
  @Roles(MemberRole.OWNER)
  initializePayment(
    @CurrentUser() user: { id: string; email: string; firstName: string },
    @CurrentTenant() tenant: { id: string },
    @Body() body: { planId: string; interval: PlanInterval },
  ) {
    return this.billingService.initializePayment({
      tenantId: tenant.id,
      planId: body.planId,
      interval: body.interval,
      userEmail: user.email,
      userName: user.firstName,
    });
  }

  @Get('subscription')
  getSubscription(@CurrentTenant() tenant: { id: string }) {
    return this.billingService.getSubscription(tenant.id);
  }

  @Get('invoices')
  getInvoices(@CurrentTenant() tenant: { id: string }) {
    return this.billingService.getInvoices(tenant.id);
  }

  @Delete('subscription')
  @Roles(MemberRole.OWNER)
  cancelSubscription(@CurrentTenant() tenant: { id: string }) {
    return this.billingService.cancelSubscription(tenant.id);
  }
}

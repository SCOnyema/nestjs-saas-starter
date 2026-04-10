import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { MemberRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { CurrentTenant } from '../common/decorators/current-tenant.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { TenantsService } from './tenants.service';

@Controller('tenants')
export class TenantsController {
  constructor(private tenantsService: TenantsService) {}

  @Post()
  create(
    @CurrentUser() user: { id: string },
    @Body() body: { name: string; slug: string },
  ) {
    return this.tenantsService.createTenant(user.id, body);
  }

  @Get()
  myTenants(@CurrentUser() user: { id: string }) {
    return this.tenantsService.getUserTenants(user.id);
  }

  @Get(':tenantId')
  getTenant(@Param('tenantId') tenantId: string) {
    return this.tenantsService.getTenant(tenantId);
  }

  @Patch(':tenantId')
  @Roles(MemberRole.OWNER, MemberRole.ADMIN)
  updateTenant(
    @Param('tenantId') tenantId: string,
    @Body() body: { name?: string; logoUrl?: string },
  ) {
    return this.tenantsService.updateTenant(tenantId, body);
  }

  @Post(':tenantId/members')
  @Roles(MemberRole.OWNER, MemberRole.ADMIN)
  inviteMember(
    @Param('tenantId') tenantId: string,
    @Body() body: { email: string; role: MemberRole },
  ) {
    return this.tenantsService.inviteMember(tenantId, body);
  }

  @Patch(':tenantId/members/:userId')
  @Roles(MemberRole.OWNER)
  updateMemberRole(
    @Param('tenantId') tenantId: string,
    @Param('userId') userId: string,
    @Body() body: { role: MemberRole },
  ) {
    return this.tenantsService.updateMemberRole(tenantId, userId, body.role);
  }

  @Delete(':tenantId/members/:userId')
  removeMember(
    @Param('tenantId') tenantId: string,
    @Param('userId') userId: string,
    @CurrentUser() user: { id: string },
  ) {
    return this.tenantsService.removeMember(tenantId, userId, user.id);
  }
}

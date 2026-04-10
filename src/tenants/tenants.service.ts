import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MemberRole } from '@prisma/client';

@Injectable()
export class TenantsService {
  constructor(private prisma: PrismaService) {}

  async createTenant(userId: string, dto: { name: string; slug: string }) {
    const existing = await this.prisma.tenant.findUnique({
      where: { slug: dto.slug },
    });
    if (existing) throw new ConflictException('Slug already taken');

    const tenant = await this.prisma.tenant.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        members: {
          create: {
            userId,
            role: MemberRole.OWNER,
          },
        },
      },
      include: { members: true },
    });

    return tenant;
  }

  async getUserTenants(userId: string) {
    return this.prisma.tenantMember.findMany({
      where: { userId },
      include: { tenant: true },
    });
  }

  async getTenant(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        members: {
          include: { user: { select: { id: true, email: true, firstName: true, lastName: true, avatarUrl: true } } },
        },
        subscription: { include: { plan: true } },
      },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');
    return tenant;
  }

  async inviteMember(tenantId: string, dto: { email: string; role: MemberRole }) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user) throw new NotFoundException('No user found with that email');

    const existing = await this.prisma.tenantMember.findUnique({
      where: { tenantId_userId: { tenantId, userId: user.id } },
    });
    if (existing) throw new ConflictException('User is already a member');

    return this.prisma.tenantMember.create({
      data: { tenantId, userId: user.id, role: dto.role },
      include: {
        user: { select: { id: true, email: true, firstName: true, lastName: true } },
      },
    });
  }

  async updateMemberRole(
    tenantId: string,
    targetUserId: string,
    role: MemberRole,
  ) {
    const membership = await this.prisma.tenantMember.findUnique({
      where: { tenantId_userId: { tenantId, userId: targetUserId } },
    });
    if (!membership) throw new NotFoundException('Member not found');
    if (membership.role === MemberRole.OWNER) {
      throw new ForbiddenException('Cannot change role of tenant owner');
    }

    return this.prisma.tenantMember.update({
      where: { tenantId_userId: { tenantId, userId: targetUserId } },
      data: { role },
    });
  }

  async removeMember(tenantId: string, targetUserId: string, requestingUserId: string) {
    const membership = await this.prisma.tenantMember.findUnique({
      where: { tenantId_userId: { tenantId, userId: targetUserId } },
    });
    if (!membership) throw new NotFoundException('Member not found');
    if (membership.role === MemberRole.OWNER) {
      throw new ForbiddenException('Cannot remove tenant owner');
    }

    const requester = await this.prisma.tenantMember.findUnique({
      where: { tenantId_userId: { tenantId, userId: requestingUserId } },
    });
    const isSelf = targetUserId === requestingUserId;
    const isAdminOrOwner =
      requester?.role === MemberRole.ADMIN ||
      requester?.role === MemberRole.OWNER;

    if (!isSelf && !isAdminOrOwner) {
      throw new ForbiddenException('Insufficient permissions');
    }

    await this.prisma.tenantMember.delete({
      where: { tenantId_userId: { tenantId, userId: targetUserId } },
    });

    return { message: 'Member removed successfully' };
  }

  async updateTenant(tenantId: string, dto: { name?: string; logoUrl?: string }) {
    return this.prisma.tenant.update({
      where: { id: tenantId },
      data: dto,
    });
  }
}

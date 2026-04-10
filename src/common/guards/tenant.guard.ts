import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    private prisma: PrismaService,
    private reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) return true;

    const tenantSlug: string | undefined =
      request.headers['x-tenant-slug'] ?? request.params?.tenantSlug;

    if (!tenantSlug) return true;

    const tenant = await this.prisma.tenant.findUnique({
      where: { slug: tenantSlug },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');

    const membership = await this.prisma.tenantMember.findUnique({
      where: {
        tenantId_userId: { tenantId: tenant.id, userId: user.id },
      },
    });
    if (!membership) throw new ForbiddenException('Not a member of this tenant');

    request.tenant = tenant;
    request.membership = membership;
    return true;
  }
}

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlansService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.plan.findMany({
      where: { isActive: true },
      orderBy: { monthlyPrice: 'asc' },
    });
  }

  async findById(id: string) {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan) throw new NotFoundException('Plan not found');
    return plan;
  }

  async seedPlans() {
    const plans = [
      {
        name: 'Starter',
        description: 'Perfect for small teams getting started.',
        monthlyPrice: 15000,
        yearlyPrice: 150000,
        currency: 'NGN',
        features: {
          maxSeats: 3,
          apiAccess: false,
          customDomain: false,
          prioritySupport: false,
        },
      },
      {
        name: 'Business',
        description: 'For growing teams that need more power.',
        monthlyPrice: 30000,
        yearlyPrice: 300000,
        currency: 'NGN',
        features: {
          maxSeats: 10,
          apiAccess: true,
          customDomain: false,
          prioritySupport: false,
        },
      },
      {
        name: 'Pro',
        description: 'Full power for large operations.',
        monthlyPrice: 55000,
        yearlyPrice: 550000,
        currency: 'NGN',
        features: {
          maxSeats: -1,
          apiAccess: true,
          customDomain: true,
          prioritySupport: true,
        },
      },
    ];

    for (const plan of plans) {
      await this.prisma.plan.upsert({
        where: { name: plan.name } as any,
        update: plan,
        create: plan,
      });
    }

    return { message: 'Plans seeded successfully' };
  }
}

import { PrismaClient, MemberRole, UserStatus } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcryptjs';

const adapter = new PrismaPg(process.env.DATABASE_URL as string);
const prisma = new PrismaClient({ adapter });

async function main() {
  // ─── Plans ──────────────────────────────────────────────────────────────
  const planDefs = [
    {
      name: 'Starter',
      description: 'Perfect for small teams getting started.',
      monthlyPrice: 15000,
      yearlyPrice: 150000,
      currency: 'NGN',
      features: { maxSeats: 3, apiAccess: false, customDomain: false, prioritySupport: false },
    },
    {
      name: 'Business',
      description: 'For growing teams that need more power.',
      monthlyPrice: 30000,
      yearlyPrice: 300000,
      currency: 'NGN',
      features: { maxSeats: 10, apiAccess: true, customDomain: false, prioritySupport: false },
    },
    {
      name: 'Pro',
      description: 'Full power for large operations.',
      monthlyPrice: 55000,
      yearlyPrice: 550000,
      currency: 'NGN',
      features: { maxSeats: -1, apiAccess: true, customDomain: true, prioritySupport: true },
    },
  ];

  let plansUpserted = 0;
  for (const plan of planDefs) {
    const existing = await prisma.plan.findFirst({ where: { name: plan.name } });
    if (existing) {
      await prisma.plan.update({ where: { id: existing.id }, data: plan });
    } else {
      await prisma.plan.create({ data: plan });
    }
    plansUpserted++;
  }

  // ─── Demo user ──────────────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash('Demo@1234', 12);

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@demo.com' },
    update: {},
    create: {
      email: 'admin@demo.com',
      passwordHash,
      firstName: 'Demo',
      lastName: 'Admin',
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    },
  });

  // ─── Demo tenant + membership ────────────────────────────────────────────
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'demo-company' },
    update: {},
    create: {
      name: 'Demo Company',
      slug: 'demo-company',
    },
  });

  await prisma.tenantMember.upsert({
    where: { tenantId_userId: { tenantId: tenant.id, userId: adminUser.id } },
    update: {},
    create: {
      tenantId: tenant.id,
      userId: adminUser.id,
      role: MemberRole.OWNER,
    },
  });

  console.log('\n✅ Seed complete');
  console.log(`   Plans    : ${plansUpserted} upserted (Starter, Business, Pro)`);
  console.log(`   Users    : 1 upserted (admin@demo.com)`);
  console.log(`   Tenants  : 1 upserted (demo-company)`);
  console.log(`   Members  : 1 upserted (admin → demo-company as OWNER)\n`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

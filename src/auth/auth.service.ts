import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { UserStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
    private mail: MailService,
    private redis: RedisService,
  ) {}

  // ─── Register ────────────────────────────────────────────────────────────
  async register(dto: {
    email: string;
    password: string;
    firstName: string;
    lastName?: string;
  }) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already in use');

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        status: UserStatus.PENDING_VERIFICATION,
      },
    });

    await this.sendVerificationEmail(user.id, user.email, user.firstName ?? 'there');

    return { message: 'Registration successful. Check your email to verify your account.' };
  }

  // ─── Login ────────────────────────────────────────────────────────────────
  async login(dto: { email: string; password: string }) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });

    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status === UserStatus.SUSPENDED) {
      throw new UnauthorizedException('Account suspended');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return this.generateTokens(user.id, user.email);
  }

  // ─── Refresh ──────────────────────────────────────────────────────────────
  async refresh(userId: string, email: string, oldTokenHash: string) {
    await this.prisma.refreshToken.update({
      where: { tokenHash: oldTokenHash },
      data: { revokedAt: new Date() },
    });

    return this.generateTokens(userId, email);
  }

  // ─── Logout ───────────────────────────────────────────────────────────────
  async logout(rawRefreshToken: string) {
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');

    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return { message: 'Logged out successfully' };
  }

  // ─── Verify Email ─────────────────────────────────────────────────────────
  async verifyEmail(token: string) {
    const userId = await this.redis.get(`email-verify:${token}`);
    if (!userId) throw new BadRequestException('Invalid or expired verification link');

    await this.prisma.user.update({
      where: { id: userId },
      data: { emailVerifiedAt: new Date(), status: UserStatus.ACTIVE },
    });

    await this.redis.del(`email-verify:${token}`);

    return { message: 'Email verified successfully' };
  }

  // ─── Resend Verification ──────────────────────────────────────────────────
  async resendVerification(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || user.emailVerifiedAt) {
      return { message: 'If your email is unverified, a new link has been sent.' };
    }

    await this.sendVerificationEmail(user.id, user.email, user.firstName ?? 'there');
    return { message: 'If your email is unverified, a new link has been sent.' };
  }

  // ─── Forgot Password ──────────────────────────────────────────────────────
  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      await this.redis.setEx(`password-reset:${token}`, 3600, user.id);

      const resetUrl = `${this.config.get<string>('frontendUrl')}/auth/reset-password?token=${token}`;
      await this.mail.sendPasswordResetEmail(user.email, user.firstName ?? 'there', resetUrl);
    }

    return { message: 'If that email exists, a reset link has been sent.' };
  }

  // ─── Reset Password ───────────────────────────────────────────────────────
  async resetPassword(token: string, newPassword: string) {
    const userId = await this.redis.get(`password-reset:${token}`);
    if (!userId) throw new BadRequestException('Invalid or expired reset link');

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await this.redis.del(`password-reset:${token}`);

    return { message: 'Password reset successfully. Please log in again.' };
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────
  private async generateTokens(userId: string, email: string) {
    const payload = { sub: userId, email };

    const accessToken = this.jwt.sign(payload, {
      secret: this.config.get<string>('jwt.accessSecret'),
      expiresIn: (this.config.get<string>('jwt.accessExpiresIn') ?? '15m') as any,
    });

    const rawRefreshToken = crypto.randomBytes(64).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.prisma.refreshToken.create({
      data: { userId, tokenHash, expiresAt },
    });

    return { accessToken, refreshToken: rawRefreshToken };
  }

  private async sendVerificationEmail(userId: string, email: string, firstName: string) {
    const token = crypto.randomBytes(32).toString('hex');
    await this.redis.setEx(`email-verify:${token}`, 86400, userId);

    const verifyUrl = `${this.config.get<string>('frontendUrl')}/auth/verify-email?token=${token}`;
    await this.mail.sendVerificationEmail(email, firstName, verifyUrl);
  }
}

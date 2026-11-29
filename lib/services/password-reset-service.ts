import { createHash, randomBytes } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

import { prisma } from '@/lib/prisma';
import { sendPasswordResetEmail } from '@/lib/email/gmail';

const TOKEN_LIFETIME_MS = 60 * 60 * 1000;
const REQUEST_COOLDOWN_MS = 60 * 1000;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export class PasswordResetService {
  constructor(private readonly prismaClient: PrismaClient = prisma) {}

  async requestReset(email: string): Promise<void> {
    const user = await this.prismaClient.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: { id: true, email: true },
    });

    if (!user) return;

    const currentToken = await this.prismaClient.passwordResetToken.findUnique({
      where: { userId: user.id },
      select: { createdAt: true },
    });
    const cooldownCutoff = new Date(Date.now() - REQUEST_COOLDOWN_MS);
    if (currentToken && currentToken.createdAt > cooldownCutoff) return;

    const token = randomBytes(32).toString('hex');
    const tokenHash = hashToken(token);
    const now = new Date();
    await this.prismaClient.passwordResetToken.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(now.getTime() + TOKEN_LIFETIME_MS),
      },
      update: {
        tokenHash,
        expiresAt: new Date(now.getTime() + TOKEN_LIFETIME_MS),
        createdAt: now,
      },
    });

    try {
      await sendPasswordResetEmail(user.email, token);
    } catch (error) {
      await this.prismaClient.passwordResetToken.deleteMany({
        where: { userId: user.id, tokenHash },
      });
      throw error;
    }
  }

  async resetPassword(token: unknown, password: string): Promise<boolean> {
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return false;

    const tokenHash = hashToken(token);
    const savedToken = await this.prismaClient.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, expiresAt: true },
    });
    if (!savedToken) return false;

    const now = new Date();
    if (savedToken.expiresAt <= now) {
      await this.prismaClient.passwordResetToken.deleteMany({
        where: { id: savedToken.id },
      });
      return false;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    return this.prismaClient.$transaction(async (tx) => {
      const consumedToken = await tx.passwordResetToken.deleteMany({
        where: { id: savedToken.id, expiresAt: { gt: now } },
      });
      if (consumedToken.count !== 1) return false;

      const updatedUser = await tx.user.updateMany({
        where: { id: savedToken.userId },
        data: { password: hashedPassword },
      });
      return updatedUser.count === 1;
    });
  }
}

export const passwordResetService = new PasswordResetService();

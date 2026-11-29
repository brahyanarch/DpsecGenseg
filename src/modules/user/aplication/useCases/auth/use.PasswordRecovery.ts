import { createHash, randomBytes } from "crypto";
import { prisma } from "../../../../../shared/database/prisma.client";
import { hashPassword } from "../../../../../shared/services/password.service";
import { EmailService, SmtpEmailService } from "../../../../../shared/email/email.service";

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

export class usePasswordRecovery {
    constructor(private readonly emailService: EmailService = new SmtpEmailService()) {}

    public async request(cEmail: unknown): Promise<void> {
        if (typeof cEmail !== "string") return;
        const email = cEmail.trim().toLowerCase();
        if (!email) return;

        const user = await prisma.user.findFirst({
            where: { cEmail: email, lActivo: true, lVigente: true, cLoginMethod: "LOCAL", cPassword: { not: null } },
            select: { idUser: true, cEmail: true }
        });
        if (!user) return;

        const token = randomBytes(32).toString("base64url");
        const cTokenHash = tokenHash(token);
        const dExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
        await prisma.$transaction(async tx => {
            await tx.passwordResetToken.updateMany({ where: { idUser: user.idUser, dUsedAt: null }, data: { dUsedAt: new Date() } });
            await tx.passwordResetToken.create({ data: { idUser: user.idUser, cTokenHash, dExpiresAt } });
        });

        try {
            await this.emailService.sendPasswordResetEmail({ to: user.cEmail, token, expiresAt: dExpiresAt });
        } catch {
            // Preserve the generic response so delivery failures cannot reveal account eligibility.
        }
    }

    public async reset(token: string, password: string): Promise<void> {
        const cTokenHash = tokenHash(token);
        const cPassword = await hashPassword(password);
        const now = new Date();
        await prisma.$transaction(async tx => {
            const reset = await tx.passwordResetToken.findUnique({ where: { cTokenHash } });
            if (!reset || reset.dUsedAt || reset.dExpiresAt <= now) throw new Error("PASSWORD_RESET_TOKEN_INVALID");

            const claimed = await tx.passwordResetToken.updateMany({
                where: { idPasswordResetToken: reset.idPasswordResetToken, cTokenHash, dUsedAt: null, dExpiresAt: { gt: now } },
                data: { dUsedAt: now }
            });
            if (claimed.count !== 1) throw new Error("PASSWORD_RESET_TOKEN_INVALID");

            await tx.user.update({ where: { idUser: reset.idUser }, data: { cPassword } });
            await tx.passwordResetToken.updateMany({
                where: { idUser: reset.idUser, idPasswordResetToken: { not: reset.idPasswordResetToken }, dUsedAt: null },
                data: { dUsedAt: now }
            });
        });
    }
}

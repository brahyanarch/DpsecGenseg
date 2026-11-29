import { createHash } from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../../../../shared/database/prisma.client";
import { generateToken } from "../../../../../shared/services/auth.service";
import { hashPassword } from "../../../../../shared/services/password.service";
import { appError } from "../../../domain/exceptions/app.Error";

type RegistrationData = {
    token: string;
    cPassword: string;
    cNombre: string;
    cDni?: string;
    cAPaterno?: string;
    cAMaterno?: string;
};

const invitationStateError = (state: "INVALID" | "USED" | "EXPIRED") => {
    const messages = {
        INVALID: ["INVITATION_TOKEN_INVALID", "La invitación no es válida", "Invitation token not found"],
        USED: ["INVITATION_TOKEN_USED", "La invitación ya fue utilizada", "Invitation was already used"],
        EXPIRED: ["INVITATION_TOKEN_EXPIRED", "La invitación venció", "Invitation has expired"]
    } as const;
    const [code, message, technical] = messages[state];
    return new appError(code, message, technical, true);
};

const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

export class useInvitationRegistration {
    public async validate(token: string) {
        if (typeof token !== "string" || !token.trim()) throw invitationStateError("INVALID");
        const invitation = await prisma.invitation.findUnique({ where: { cToken: tokenHash(token) } });
        if (!invitation) throw invitationStateError("INVALID");
        if (invitation.lIsUsed) throw invitationStateError("USED");
        if (invitation.dExpiresAt <= new Date()) throw invitationStateError("EXPIRED");
        return { valid: true, cEmail: invitation.cEmail };
    }

    public async accept(data: RegistrationData) {
        const cToken = tokenHash(data.token);
        const cPassword = await hashPassword(data.cPassword);
        try {
            return await prisma.$transaction(async tx => {
                const invitation = await tx.invitation.findUnique({ where: { cToken } });
                if (!invitation) throw invitationStateError("INVALID");
                if (invitation.lIsUsed) throw invitationStateError("USED");
                const now = new Date();
                if (invitation.dExpiresAt <= now) throw invitationStateError("EXPIRED");

                const claimed = await tx.invitation.updateMany({
                    where: { idInvitation: invitation.idInvitation, cToken, lIsUsed: false, dExpiresAt: { gt: now } },
                    data: { lIsUsed: true }
                });
                if (claimed.count !== 1) {
                    const current = await tx.invitation.findUnique({ where: { idInvitation: invitation.idInvitation } });
                    if (!current) throw invitationStateError("INVALID");
                    if (current.lIsUsed) throw invitationStateError("USED");
                    throw invitationStateError("EXPIRED");
                }

                const user = await tx.user.create({
                    data: {
                        cEmail: invitation.cEmail,
                        cPassword,
                        cLoginMethod: "LOCAL",
                        cNombre: data.cNombre.trim(),
                        cDni: data.cDni?.trim() || null,
                        cAPaterno: data.cAPaterno?.trim() || null,
                        cAMaterno: data.cAMaterno?.trim() || null
                    }
                });
                const assignment = await tx.userRoleAssignment.create({
                    data: { idUser: user.idUser, idRol: invitation.idRol, idOficina: invitation.idOficina }
                });
                return { idUser: user.idUser, idUserRoleAssignment: assignment.idUserRoleAssignment, cEmail: user.cEmail };
            });
        } catch (error) {
            if (error instanceof appError) throw error;
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
                const target = error.meta?.target;
                const code = Array.isArray(target) && target.includes("cDni") ? "USER_DNI_CONFLICT" : "USER_EMAIL_CONFLICT";
                throw new appError(code, "El correo o DNI ya está registrado", "Unique user field conflict", true);
            }
            throw error;
        }
    }
}

export const issueInvitationRegistrationToken = (data: { idUser: number; idUserRoleAssignment: number; cEmail: string }) =>
    generateToken({ nId: data.idUser, cEmail: data.cEmail, idActiveAssignment: data.idUserRoleAssignment });

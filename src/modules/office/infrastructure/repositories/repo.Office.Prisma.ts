import { prisma } from "../../../../shared/database/prisma.client";
import { SecurityContext } from "../../../../shared/types/security";
import { CreateOfficeData, Office, OfficeAssignmentListItem, OfficeInvitationListItem, OfficeInvitationState, OfficeListItem, OfficeStatusResult, UpdateOfficeData } from "../../domain/entities/ent.Office";
import { portOfficeRepository } from "../../domain/repositories/port.Office.Repository";

export class repoOfficePrisma implements portOfficeRepository {
    async createOffice(data: CreateOfficeData): Promise<Office> {
        return prisma.oficina.create({
            data: { ...data, lActivo: true, lVigente: true }
        });
    }

    async findOwnOffice(context: SecurityContext): Promise<Office | null> {
        return prisma.oficina.findFirst({
            where: { idOficina: context.idOficina!, lActivo: true, lVigente: true }
        });
    }

    async findActiveOffices(): Promise<Office[]> {
        return prisma.oficina.findMany({ where: { lActivo: true, lVigente: true } });
    }

    async findOwnOfficeById(context: SecurityContext, idOficina: number): Promise<Office | null> {
        return prisma.oficina.findFirst({
            where: { idOficina, AND: { idOficina: context.idOficina! }, lActivo: true, lVigente: true }
        });
    }

    async findActiveOfficeById(idOficina: number): Promise<Office | null> {
        return prisma.oficina.findFirst({ where: { idOficina, lActivo: true, lVigente: true } });
    }

    async updateOwnOffice(context: SecurityContext, idOficina: number, data: UpdateOfficeData): Promise<Office | null> {
        const result = await prisma.oficina.updateMany({
            where: { idOficina, AND: { idOficina: context.idOficina! }, lActivo: true, lVigente: true },
            data
        });
        if (!result.count) return null;
        return this.findOwnOfficeById(context, idOficina);
    }

    async findOfficesPage(skip: number, take: number, search?: string, lActivo?: boolean): Promise<{ oficinas: OfficeListItem[], total: number }> {
        const where: any = { lVigente: true };

        if (typeof lActivo === "boolean") {
            where.lActivo = lActivo;
        }

        if (search) {
            where.OR = [
                { cNombreOficina: { contains: search, mode: "insensitive" } },
                { cAbrevOficina: { contains: search, mode: "insensitive" } }
            ];
        }

        const [total, rows] = await prisma.$transaction([
            prisma.oficina.count({ where }),
            prisma.oficina.findMany({
                where,
                skip,
                take,
                orderBy: { cNombreOficina: "asc" },
                select: {
                    idOficina: true,
                    cNombreOficina: true,
                    cAbrevOficina: true,
                    lActivo: true,
                    lVigente: true,
                    dCreatedAt: true,
                    dUpdatedAt: true
                }
            })
        ]);

        const ids = rows.map(r => r.idOficina);
        const userCounts = await this.countDistinctUsersByOffices(ids);
        const pendingCounts = await this.countPendingInvitationsByOffices(ids);
        const usedCounts = await this.countUsedInvitationsByOffices(ids);

        return {
            oficinas: rows.map(r => ({
                ...r,
                nUsuariosAsignados: userCounts.get(r.idOficina) ?? 0,
                nInvitacionesPendientes: pendingCounts.get(r.idOficina) ?? 0,
                nInvitacionesUsadas: usedCounts.get(r.idOficina) ?? 0
            })),
            total
        };
    }

    async findOfficeWithCountsById(idOficina: number): Promise<OfficeListItem | null> {
        const office = await prisma.oficina.findFirst({
            where: { idOficina, lVigente: true }
        });

        if (!office) {
            return null;
        }

        const nUsuariosAsignados = await this.countDistinctUsersByOffice(idOficina);
        const nInvitacionesPendientes = await this.countPendingInvitationsByOffice(idOficina);
        const nInvitacionesUsadas = await this.countUsedInvitationsByOffice(idOficina);

        return { ...office, nUsuariosAsignados, nInvitacionesPendientes, nInvitacionesUsadas };
    }

    async updateOfficeById(idOficina: number, data: UpdateOfficeData): Promise<Office | null> {
        const result = await prisma.oficina.updateMany({
            where: { idOficina, lVigente: true },
            data
        });

        if (!result.count) {
            return null;
        }

        return prisma.oficina.findFirst({ where: { idOficina, lVigente: true } });
    }

    async updateOfficeStatus(idOficina: number, lActivo: boolean): Promise<OfficeStatusResult> {
        return prisma.$transaction(async (tx) => {
            const office = await tx.oficina.findFirst({
                where: { idOficina, lVigente: true },
                select: { idOficina: true }
            });

            if (!office) {
                return { outcome: "not_found" } as const;
            }

            if (lActivo === false) {
                const now = new Date();
                const nAsignaciones = await tx.userRoleAssignment.count({
                    where: {
                        idOficina,
                        lActivo: true,
                        lVigente: true,
                        OR: [{ dExpiresAt: null }, { dExpiresAt: { gt: now } }]
                    }
                });

                if (nAsignaciones > 0) {
                    return { outcome: "blocked", nAsignaciones } as const;
                }
            }

            const updated = await tx.oficina.update({
                where: { idOficina },
                data: { lActivo }
            });

            return { outcome: "updated", office: updated } as const;
        });
    }

    private activeAssignmentWhere(idOficina?: number | number[]) {
        const now = new Date();
        return {
            ...(idOficina === undefined ? {} : { idOficina: Array.isArray(idOficina) ? { in: idOficina } : idOficina }),
            lActivo: true,
            lVigente: true,
            OR: [{ dExpiresAt: null }, { dExpiresAt: { gt: now } }]
        };
    }

    private async countDistinctUsersByOffice(idOficina: number): Promise<number> {
        const rows = await prisma.userRoleAssignment.findMany({
            where: this.activeAssignmentWhere(idOficina),
            distinct: ["idUser"],
            select: { idUser: true }
        });
        return rows.length;
    }

    private async countDistinctUsersByOffices(idOficinas: number[]): Promise<Map<number, number>> {
        const counts = new Map<number, number>();
        if (idOficinas.length === 0) return counts;

        const rows = await prisma.userRoleAssignment.findMany({
            where: this.activeAssignmentWhere(idOficinas),
            distinct: ["idOficina", "idUser"],
            select: { idOficina: true, idUser: true }
        });

        for (const row of rows) {
            if (row.idOficina == null) continue;
            counts.set(row.idOficina, (counts.get(row.idOficina) ?? 0) + 1);
        }

        return counts;
    }

    private async countPendingInvitationsByOffice(idOficina: number): Promise<number> {
        return prisma.invitation.count({
            where: { idOficina, lIsUsed: false, dExpiresAt: { gt: new Date() } }
        });
    }

    private async countUsedInvitationsByOffice(idOficina: number): Promise<number> {
        return prisma.invitation.count({ where: { idOficina, lIsUsed: true } });
    }

    private async countPendingInvitationsByOffices(idOficinas: number[]): Promise<Map<number, number>> {
        const counts = new Map<number, number>();
        if (idOficinas.length === 0) return counts;

        const groups = await prisma.invitation.groupBy({
            by: ["idOficina"],
            where: { idOficina: { in: idOficinas }, lIsUsed: false, dExpiresAt: { gt: new Date() } },
            _count: { _all: true }
        });

        for (const group of groups) {
            counts.set(group.idOficina, group._count._all);
        }

        return counts;
    }

    private async countUsedInvitationsByOffices(idOficinas: number[]): Promise<Map<number, number>> {
        const counts = new Map<number, number>();
        if (idOficinas.length === 0) return counts;

        const groups = await prisma.invitation.groupBy({
            by: ["idOficina"],
            where: { idOficina: { in: idOficinas }, lIsUsed: true },
            _count: { _all: true }
        });

        for (const group of groups) {
            counts.set(group.idOficina, group._count._all);
        }

        return counts;
    }

    async officeExists(idOficina: number): Promise<boolean> {
        const found = await prisma.oficina.findFirst({
            where: { idOficina, lVigente: true },
            select: { idOficina: true }
        });
        return found !== null;
    }

    async findOfficeAssignmentsPage(idOficina: number, skip: number, take: number, lActivo?: boolean, search?: string): Promise<{ asignaciones: OfficeAssignmentListItem[], total: number }> {
        const where: any = { idOficina, lVigente: true };

        if (typeof lActivo === "boolean") {
            where.lActivo = lActivo;
        }

        if (search) {
            where.user = {
                is: {
                    OR: [
                        { cEmail: { contains: search, mode: "insensitive" } },
                        { cNombre: { contains: search, mode: "insensitive" } }
                    ]
                }
            };
        }

        const [total, rows] = await prisma.$transaction([
            prisma.userRoleAssignment.count({ where }),
            prisma.userRoleAssignment.findMany({
                where,
                skip,
                take,
                orderBy: { idUser: "asc" },
                include: {
                    user: { select: { idUser: true, cEmail: true, cNombre: true } },
                    rol: { select: { idRol: true, cNombreRol: true } }
                }
            })
        ]);

        return {
            asignaciones: rows.map(r => ({
                idUserRoleAssignment: r.idUserRoleAssignment,
                idUser: r.idUser,
                cEmail: r.user.cEmail,
                cNombre: r.user.cNombre,
                idRol: r.idRol,
                cNombreRol: r.rol.cNombreRol,
                lActivo: r.lActivo,
                lVigente: r.lVigente,
                dExpiresAt: r.dExpiresAt
            })),
            total
        };
    }

    async findOfficeInvitationsPage(idOficina: number, skip: number, take: number, estado?: OfficeInvitationState): Promise<{ invitaciones: OfficeInvitationListItem[], total: number }> {
        const now = new Date();
        const where: any = { idOficina };

        if (estado === "pendiente") {
            where.lIsUsed = false;
            where.dExpiresAt = { gt: now };
        } else if (estado === "usada") {
            where.lIsUsed = true;
        } else if (estado === "expirada") {
            where.lIsUsed = false;
            where.dExpiresAt = { lte: now };
        }

        const [total, rows] = await prisma.$transaction([
            prisma.invitation.count({ where }),
            prisma.invitation.findMany({
                where,
                skip,
                take,
                orderBy: { dCreatedAt: "desc" },
                include: { rol: { select: { idRol: true, cNombreRol: true } } }
            })
        ]);

        return {
            invitaciones: rows.map(r => ({
                idInvitation: r.idInvitation,
                cEmail: r.cEmail,
                idRol: r.idRol,
                cNombreRol: r.rol.cNombreRol,
                dExpiresAt: r.dExpiresAt,
                lIsUsed: r.lIsUsed,
                lPendiente: !r.lIsUsed && r.dExpiresAt > now,
                dCreatedAt: r.dCreatedAt
            })),
            total
        };
    }
}

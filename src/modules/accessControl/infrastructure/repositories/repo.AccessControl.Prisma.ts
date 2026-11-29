import { prisma } from "../../../../shared/database/prisma.client";
import { portAccessControlRepository } from "../../domain/repositories/port.AccessControl.Repository";
import { entRol } from "../../domain/entities/ent.Rol";
import { entPermiso } from "../../domain/entities/ent.Permiso";
import { SecurityContext } from "../../../../shared/types/security";

export class repoAccessControlPrisma implements portAccessControlRepository {

    async createRole(rol: entRol): Promise<void> {
        await prisma.$transaction(async (tx) => {
            // 1. Crear el Rol
            const newRol = await tx.rol.create({
                data: {
                    cNombreRol: rol.cNombreRol,
                    cAbrevRol: rol.cAbrevRol,
                    lActivo: rol.lActivo,
                    lVigente: rol.lVigente
                }
            });

            // 2. Link every active and current permission explicitly
            const permissions = await tx.permiso.findMany({
                where: { lActivo: true, lVigente: true }
            });

            // 3. Crear las asociaciones en DetallePermiso
            if (permissions.length > 0) {
                await tx.detallePermiso.createMany({
                    data: permissions.map(p => ({
                        idRol: newRol.idRol,
                        idPermiso: p.idPermiso,
                        lActivo: true,
                        lVigente: true
                    }))
                });
            }
        });
    }

    async createPermission(permiso: entPermiso): Promise<void> {
        await prisma.$transaction(async (tx) => {
            // 1. Crear el Permiso
            const newPermiso = await tx.permiso.create({
                data: {
                    cNombrePermiso: permiso.cNombrePermiso,
                    cAbrevPermiso: permiso.cAbrevPermiso,
                    lActivo: permiso.lActivo,
                    lVigente: permiso.lVigente
                }
            });

            // 2. Link the permission explicitly to every active and current role
            const roles = await tx.rol.findMany({
                where: { lActivo: true, lVigente: true }
            });

            // 3. Crear las asociaciones en DetallePermiso
            if (roles.length > 0) {
                await tx.detallePermiso.createMany({
                    data: roles.map(r => ({
                        idRol: r.idRol,
                        idPermiso: newPermiso.idPermiso,
                        lActivo: true,
                        lVigente: true
                    }))
                });
            }
        });
    }

    async findValidPermissions(): Promise<entPermiso[]> {
        const results = await prisma.permiso.findMany({
            where: { lVigente: true }
        });
        return results.map(p => new entPermiso(p.idPermiso, p.cNombrePermiso, p.cAbrevPermiso, p.lActivo, p.lVigente));
    }

    async findValidRoles(): Promise<entRol[]> {
        const results = await prisma.rol.findMany({
            where: { lVigente: true },
        });
        return results.map(r => new entRol(r.idRol, r.cNombreRol, r.cAbrevRol, r.lActivo, r.lVigente));
    }

    async findRolesWithScope(_context: SecurityContext, skip: number, take: number): Promise<{ roles: entRol[], total: number }> {
        const where: any = { lActivo: true, lVigente: true };

        const [total, rolesDb] = await prisma.$transaction([
            prisma.rol.count({ where }),
            prisma.rol.findMany({
                where,
                skip,
                take,
                orderBy: { cNombreRol: 'asc' },
            })
        ]);

        return {
            roles: rolesDb.map(r => new entRol(r.idRol, r.cNombreRol, r.cAbrevRol, r.lActivo, r.lVigente)),
            total
        };
    }

    async findRoleByIdWithPermissions(idRol: number): Promise<{ rol: entRol, permisos: { permiso: entPermiso, lActivo: boolean }[] } | null> {
        const rolDb = await prisma.rol.findFirst({
            where: { idRol, lActivo: true, lVigente: true },
            include: {
                detallePermisos: {
                    where: {
                        lVigente: true,
                        permiso: { is: { lVigente: true } }
                    },
                    include: { permiso: true }
                }
            }
        });

        if (!rolDb) {
            return null;
        }

        const permisos = rolDb.detallePermisos
            .map(d => ({
                permiso: new entPermiso(d.permiso.idPermiso, d.permiso.cNombrePermiso, d.permiso.cAbrevPermiso, d.permiso.lActivo, d.permiso.lVigente),
                lActivo: d.lActivo
            }))
            .sort((a, b) => a.permiso.cNombrePermiso.localeCompare(b.permiso.cNombrePermiso));

        return {
            rol: new entRol(rolDb.idRol, rolDb.cNombreRol, rolDb.cAbrevRol, rolDb.lActivo, rolDb.lVigente),
            permisos
        };
    }

    async updateRolePermissionStatus(idRol: number, idPermiso: number, lActivo: boolean): Promise<{ idRol: number, idPermiso: number, lActivo: boolean } | null> {
        return prisma.$transaction(async (tx) => {
            const rol = await tx.rol.findFirst({
                where: { idRol, lActivo: true, lVigente: true },
                select: { idRol: true }
            });

            if (!rol) {
                return null;
            }

            const permiso = await tx.permiso.findFirst({
                where: { idPermiso, lVigente: true },
                select: { idPermiso: true }
            });

            if (!permiso) {
                return null;
            }

            const detalle = await tx.detallePermiso.upsert({
                where: { unique_detalle_permiso: { idRol, idPermiso } },
                update: { lActivo },
                create: { idRol, idPermiso, lActivo, lVigente: true }
            });

            return { idRol: detalle.idRol, idPermiso: detalle.idPermiso, lActivo: detalle.lActivo };
        });
    }

    async findPermissionsWithScope(_context: SecurityContext, skip: number, take: number, search?: string, lActivo?: boolean): Promise<{ permisos: { permiso: entPermiso, nRoles: number }[], total: number }> {
        const where: any = { lVigente: true };

        if (typeof lActivo === "boolean") {
            where.lActivo = lActivo;
        }

        if (search) {
            where.OR = [
                { cNombrePermiso: { contains: search, mode: "insensitive" } },
                { cAbrevPermiso: { contains: search, mode: "insensitive" } }
            ];
        }

        const [total, rows] = await prisma.$transaction([
            prisma.permiso.count({ where }),
            prisma.permiso.findMany({
                where,
                skip,
                take,
                orderBy: { cNombrePermiso: "asc" },
                include: {
                    _count: {
                        select: { detallePermisos: { where: { lActivo: true, lVigente: true } } }
                    }
                }
            })
        ]);

        return {
            permisos: rows.map(r => ({
                permiso: new entPermiso(r.idPermiso, r.cNombrePermiso, r.cAbrevPermiso, r.lActivo, r.lVigente),
                nRoles: r._count.detallePermisos
            })),
            total
        };
    }

    async updatePermission(idPermiso: number, data: { cAbrevPermiso?: string | null, lActivo?: boolean }): Promise<{ idPermiso: number, cNombrePermiso: string, cAbrevPermiso: string | null, lActivo: boolean, lVigente: boolean } | null> {
        return prisma.$transaction(async (tx) => {
            const existing = await tx.permiso.findFirst({
                where: { idPermiso, lVigente: true },
                select: { idPermiso: true }
            });

            if (!existing) {
                return null;
            }

            const updated = await tx.permiso.update({
                where: { idPermiso },
                data: {
                    ...(data.cAbrevPermiso !== undefined ? { cAbrevPermiso: data.cAbrevPermiso } : {}),
                    ...(data.lActivo !== undefined ? { lActivo: data.lActivo } : {})
                }
            });

            return {
                idPermiso: updated.idPermiso,
                cNombrePermiso: updated.cNombrePermiso,
                cAbrevPermiso: updated.cAbrevPermiso,
                lActivo: updated.lActivo,
                lVigente: updated.lVigente
            };
        });
    }
}

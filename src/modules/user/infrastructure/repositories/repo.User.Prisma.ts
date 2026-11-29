// src/infrastructure/repositories/repo.User.Prisma.ts
import { prisma } from "../../../../shared/database/prisma.client";
import { portUserRepository } from "../../domain/repositories/port.User.Repository";
import { entUser } from "../../domain/entities/ent.User";
import { UserMapper } from "../mappers/User.Mapper";
import { AssignRoleDTO } from "../http/dto/dto.AssignRole";
import { appError } from "../../domain/exceptions/app.Error";
import { SecurityContext } from "../../../../shared/types/security";
import { UserFilter } from "../../../../shared/types/user-filter";

export class repoUserPrisma implements portUserRepository {

    async findByEmail(cEmail: string): Promise<entUser | null> {
        const userDb = await prisma.user.findUnique({
            where: { cEmail: cEmail, lVigente: true },
            include: {
                asignaciones: { where: { lVigente: true, lActivo: true, AND: [{ OR: [{ dExpiresAt: null }, { dExpiresAt: { gt: new Date() } }] }, { rol: { lActivo: true, lVigente: true } }] }, include: { rol: { include: { detallePermisos: { where: { lActivo: true, lVigente: true, permiso: { lActivo: true, lVigente: true } }, include: { permiso: true } } } }, oficina: true } }
            }
        });
        return userDb ? UserMapper.toDomain(userDb) : null;
    }

    async findById(id: number): Promise<entUser | null> {
        const userDb = await prisma.user.findUnique({
            where: { idUser: id, lActivo: true, lVigente: true },
            include: {
                asignaciones: {
                    include: {
                        rol: {
                            include: {
                                detallePermisos: { include: { permiso: true }, where: { lVigente: true, lActivo: true, permiso: { lVigente: true, lActivo: true } } }
                            }
                        },
                        oficina: true
                    },
                    where: { lVigente: true, lActivo: true, AND: [{ OR: [{ dExpiresAt: null }, { dExpiresAt: { gt: new Date() } }] }, { rol: { lActivo: true, lVigente: true } }] }
                }
            }
        });
        return userDb ? UserMapper.toDomain(userDb) : null;
    }

    async save(user: entUser): Promise<number> {
        const userData = UserMapper.toPersistence(user);
        try {
            const createdUser = await prisma.user.create({ data: userData });
            return createdUser.idUser;
        } catch (error) {
            if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
                const target = "meta" in error && typeof error.meta === "object" && error.meta !== null && "target" in error.meta ? error.meta.target : undefined;
                if ((Array.isArray(target) && target.includes("cDni")) || (typeof target === "string" && target.includes("cDni"))) {
                    throw new appError("USER_DNI_CONFLICT", "El DNI ya está registrado", "A user already exists for this DNI", true);
                }
            }
            throw error;
        }
    }

    async updateFailedAttempts(idUser: number, attempts: number, date: Date | null): Promise<void> {
        await prisma.user.update({
            where: { idUser },
            data: { nFailedAttempts: attempts, dLastFailedAttempt: date }
        });
    }

    async updateUserStatus(idUser: number, lActivo: boolean): Promise<void> {
        await prisma.user.update({
            where: { idUser },
            data: { lActivo }
        });
    }

    async updateProfileStatus(idUsuarioUni: number, lActivo: boolean): Promise<void> {
        await prisma.userRoleAssignment.update({
            where: { idUserRoleAssignment: idUsuarioUni },
            data: { lActivo }
        });
    }

    async softDeleteUser(idUser: number): Promise<void> {
        const user = await prisma.user.findUnique({
            where: { idUser }
        });

        if (!user) return;

        const deletedAt = new Date();
        const deletedAtLabel = deletedAt.toISOString().replace(/[:.]/g, "-");
        const deletedEmail = `${user.cEmail}__deleted_${deletedAtLabel}_${idUser}`;

        await prisma.$transaction([
            prisma.userRoleAssignment.updateMany({
                where: { idUser },
                data: { lActivo: false, lVigente: false }
            }),
            prisma.user.update({
                where: { idUser },
                data: {
                    cEmail: deletedEmail,
                    lActivo: false,
                    lVigente: false,
                    dDeletedAt: deletedAt
                }
            })
        ]);
    }

    async softDeleteProfile(idUsuarioUni: number): Promise<void> {
        await prisma.userRoleAssignment.update({
            where: { idUserRoleAssignment: idUsuarioUni },
            data: { lActivo: false, lVigente: false }
        });
    }

    async assignRole(data: AssignRoleDTO): Promise<boolean | null> {
        const role = await prisma.rol.findUnique({ where: { idRol: data.idRol } });
        if (!role) throw new appError("ASSIGNMENT_ROLE_NOT_FOUND", "Rol no encontrado", "Role not found", true);
        await prisma.userRoleAssignment.create({
            data: {
                idUser: data.idUser,
                idRol: data.idRol,
                idOficina: data.idOficina ?? null,
                dExpiresAt: data.dExpiresAt || null,
            }
        });
        return true;
    }

    public async existsOficina(idOficina: number): Promise<boolean> {
        const oficina = await prisma.oficina.findUnique({
            where: { idOficina: idOficina, lVigente: true }
        });
        return !!oficina;
    }

    public async existsUser(idUser: number): Promise<boolean> {
        const user = await prisma.user.findUnique({
            where: { idUser: idUser, lVigente: true }
        });

        return !!user;
    }

    public async existsUserById(idUser: number): Promise<boolean> {
        const user = await prisma.user.findFirst({
            where: { idUser: idUser, lVigente: true }
        });

        return !!user;
    }

    public async existsProfile(idUsuarioUni: number): Promise<boolean> {
        const profile = await prisma.userRoleAssignment.findFirst({
            where: { idUserRoleAssignment: idUsuarioUni, lVigente: true }
        });

        return !!profile;
    }

    public async existsRol(idRol: number): Promise<boolean> {
        const rol = await prisma.rol.findUnique({
            where: { idRol: idRol, lActivo: true, lVigente: true }
        });

        return !!rol;
    }

    public async hasRoleInOffice(idUser: number, idRol: number, idOficina?: number | null): Promise<boolean> {
        const registro = await prisma.userRoleAssignment.findFirst({
            where: { idUser, idRol, idOficina: idOficina ?? null, lActivo: true, lVigente: true }
        });
        return !!registro;
    }

    async findUsersByScope(context: SecurityContext, filter: UserFilter): Promise<{ users: entUser[], total: number }> {
        const { search, lActivo, sortBy, sortOrder, page = 1, limit = 10 } = filter;
        const skip = (page - 1) * limit;
        const isOfficeScoped = Number.isInteger(context.idOficina) && context.idOficina! > 0;
        const now = new Date();
        const assignmentWhere: any = {
            lVigente: true,
            AND: [{ OR: [{ dExpiresAt: null }, { dExpiresAt: { gt: now } }] }, { rol: { lActivo: true, lVigente: true } }]
        };
        if (isOfficeScoped) {
            assignmentWhere.idOficina = context.idOficina;
        }

        // Filtro base: solo usuarios vigentes
        const where: any = { lVigente: true };

        // Scope filter
        if (isOfficeScoped) {
            where.asignaciones = {
                some: {
                    ...assignmentWhere,
                    oficina: { lActivo: true, lVigente: true }
                }
            };
        }

        // Advanced filter
        if (search) {
            where.OR = [
                { cNombre: { contains: search, mode: 'insensitive' } },
                { cEmail: { contains: search, mode: 'insensitive' } }
            ];
        }

        if (lActivo !== undefined) {
            where.lActivo = lActivo;
        }

        // Sorting
        const orderBy: any = {};
        if (sortBy) {
            orderBy[sortBy] = sortOrder || 'asc';
        } else {
            orderBy.cNombre = 'asc';
        }

        // Ejecutamos el conteo y la búsqueda en paralelo para optimizar
        const [total, usersDb] = await prisma.$transaction([
            prisma.user.count({ where }),
            prisma.user.findMany({
                where,
                skip,
                take: limit,
                orderBy,
                include: {
                    asignaciones: { include: { rol: { include: { detallePermisos: { include: { permiso: true } } } }, oficina: true }, where: assignmentWhere }

                }
            })
        ]);

        return {
            users: usersDb.map(u => UserMapper.toDomain(u)),
            total
        };
    }
}

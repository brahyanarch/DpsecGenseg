import { Request, Response, NextFunction } from "express";
import { prisma } from "../../../../../shared/database/prisma.client";
import { appError } from "../../../domain/exceptions/app.Error";
import { SecurityContext } from "../../../../../shared/types/security";

export const resolveScope = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
        const idActiveAssignment = req.user?.idActiveAssignment;
        if (idActiveAssignment == null) throw new appError("40302", "No hay una asignación activa asociada al token", "No active role assignment in token", true);

        const now = new Date();
        const assignment = await prisma.userRoleAssignment.findFirst({
            where: {
                idUserRoleAssignment: idActiveAssignment,
                idUser: req.user!.nId,
                lActivo: true,
                lVigente: true,
                rol: { lActivo: true, lVigente: true },
                AND: [
                    { OR: [{ dExpiresAt: null }, { dExpiresAt: { gt: now } }] },
                    { OR: [{ idOficina: null }, { oficina: { lActivo: true, lVigente: true } }] }
                ]
            },
            include: {
                rol: { include: { detallePermisos: {
                    where: { lActivo: true, lVigente: true, permiso: { lActivo: true, lVigente: true } },
                    include: { permiso: true }
                } } }
            }
        });

        if (!assignment) {
            throw new appError("40302", "La asignación activa ya no es válida", "Active role assignment is no longer valid", true);
        }

        const securityContext: SecurityContext = {
            idOficina: assignment.idOficina || null,
            idRol: assignment.idRol,
            cNombreRol: assignment.rol.cNombreRol,
            permissions: assignment.rol.detallePermisos.map(({ permiso }) => permiso.cNombrePermiso)
        };
        req.securityContext = securityContext;
        next();
    } catch (error) {
        next(error);
    }
};

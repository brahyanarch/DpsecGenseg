import { Request, Response, NextFunction } from "express";
import { prisma } from "../../../../../shared/database/prisma.client";
import { appError } from "../../../domain/exceptions/app.Error";
import { SecurityContext } from "../../../../../shared/types/security";

type ActiveTokenContext =
    | { type: "SISTEMA"; idSystemAssignment: number }
    | { type: "UNIVERSIDAD"; idProfile: number };
type ResolvedSecurityContext = SecurityContext;

export const resolveScope = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
        const activeContext = selectActiveContext(
            req.user?.idActiveProfile,
            req.user?.idActiveSystemAssignment
        );
        const securityContext = activeContext.type === "SISTEMA"
            ? await resolveSystemContext(req, activeContext.idSystemAssignment)
            : await resolveUniversityContext(req, activeContext.idProfile);

        req.securityContext = securityContext;
        next();
    } catch (error) {
        next(error);
    }
};

function selectActiveContext(
    idActiveProfile: number | null | undefined,
    idActiveSystemAssignment: number | null | undefined
): ActiveTokenContext {
    if (idActiveProfile != null && idActiveSystemAssignment != null) {
        throw new appError("40302", "El token contiene contextos incompatibles", "Token contains conflicting active contexts", true);
    }

    if (idActiveProfile == null && idActiveSystemAssignment == null) {
        throw new appError("40302", "No hay un contexto activo asociado al token", "No active context in token", true);
    }

    if (idActiveSystemAssignment != null) {
        return { type: "SISTEMA", idSystemAssignment: idActiveSystemAssignment };
    }

    return { type: "UNIVERSIDAD", idProfile: idActiveProfile! };
}

async function resolveSystemContext(req: Request, idSystemAssignment: number): Promise<ResolvedSecurityContext> {
    const assignment = await prisma.usuarioSistema.findFirst({
        where: {
            idUsuarioSistema: idSystemAssignment,
            idUser: req.user!.nId,
            lActivo: true,
            lVigente: true,
            rol: { lActivo: true, lVigente: true, cTipoRol: "SISTEMA" }
        },
        include: {
            rol: {
                include: {
                    detallePermisos: {
                        where: {
                            lActivo: true,
                            lVigente: true,
                            permiso: { lActivo: true, lVigente: true, cTipoRol: "SISTEMA" }
                        },
                        include: { permiso: true }
                    }
                }
            }
        }
    });

    if (!assignment) {
        throw new appError("40302", "La asignación de sistema ya no es válida", "Active system assignment is no longer valid", true);
    }

    return {
        idOficina: null,
        idRol: assignment.idRol,
        cNombreRol: assignment.rol.cNombreRol,
        cTipoRol: assignment.rol.cTipoRol,
        permissions: assignment.rol.detallePermisos.map(({ permiso }) => (permiso.cNombrePermiso))
    };
}

async function resolveUniversityContext(req: Request, idProfile: number): Promise<ResolvedSecurityContext> {
    const now = new Date();
    const profile = await prisma.usuarioUniversidad.findFirst({
        where: {
            idUsuarioUni: idProfile,
            idUser: req.user!.nId,
            lActivo: true,
            lVigente: true,
            OR: [{ dExpiresAt: null }, { dExpiresAt: { gt: now } }],
            rol: { lActivo: true, lVigente: true, cTipoRol: "UNIVERSIDAD" },
            oficina: { lActivo: true, lVigente: true }
        },
        include: {
            rol: {
                include: {
                    detallePermisos: {
                        include: { permiso: true },
                        where: {
                            lVigente: true,
                            lActivo: true,
                            permiso: { lVigente: true, lActivo: true, cTipoRol: "UNIVERSIDAD" }
                        }
                    }
                }
            },
            oficina: true
        }
    });

    if (!profile) {
        throw new appError("40302", "El perfil activo ya no es válido o ha sido eliminado", "Active profile is no longer valid", true);
    }

    return {
        idOficina: profile.idOficina,
        idRol: profile.idRol,
        cNombreRol: profile.rol.cNombreRol,
        cTipoRol: profile.rol.cTipoRol,
        permissions: profile.rol.detallePermisos.map(({ permiso }) => (permiso.cNombrePermiso))
    };
}

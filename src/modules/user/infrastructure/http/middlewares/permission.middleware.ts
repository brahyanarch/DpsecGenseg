import { Request, Response, NextFunction } from "express";
import { appError } from "../../../domain/exceptions/app.Error";

export const checkPermission = (cPermissionName: string) => { //  
    return (req: Request, res: Response, next: NextFunction) => {
        try {
            const securityContext = req.securityContext;

            if (!securityContext) {
                throw new appError("50001", "Contexto de seguridad no resuelto", "Security context missing", true);
            }
            

            if (!securityContext.permissions.includes(cPermissionName)) {
                throw new appError("40301", `No tienes el permiso necesario: ${cPermissionName}`, `Missing permission: ${cPermissionName}`, true);
            }


            next();
        } catch (error) {
            next(error);
        }
    };
};

export const checkAnyPermission = (...permissions: string[]) => {
    return (req: Request, res: Response, next: NextFunction) => {
        try {
            const securityContext = req.securityContext;
            if (!securityContext) {
                throw new appError("50001", "Contexto de seguridad no resuelto", "Security context missing", true);
            }
            if (!permissions.some(permission => securityContext.permissions.includes(permission))) {
                throw new appError("40301", "No tienes el permiso necesario", `Missing one of permissions: ${permissions.join(", ")}`, true);
            }
            next();
        } catch (error) {
            next(error);
        }
    };
};


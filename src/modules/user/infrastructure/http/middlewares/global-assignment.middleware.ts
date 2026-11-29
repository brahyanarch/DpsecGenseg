import { Request, Response, NextFunction } from "express";
import { appError } from "../../../domain/exceptions/app.Error";

export const requireGlobalAssignment = (req: Request, _res: Response, next: NextFunction): void => {
    if (req.securityContext?.idOficina !== null) {
        next(new appError("40301", "Se requiere una asignación global", "Global assignment required", true));
        return;
    }

    next();
};

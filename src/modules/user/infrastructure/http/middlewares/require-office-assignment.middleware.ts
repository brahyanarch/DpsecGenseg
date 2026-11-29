import { Request, Response, NextFunction } from "express";
import { appError } from "../../../domain/exceptions/app.Error";

export const requireOfficeAssignment = (req: Request, _res: Response, next: NextFunction): void => {
    const idOficina = req.securityContext?.idOficina;
    if (!Number.isInteger(idOficina) || idOficina! <= 0) {
        next(new appError("40301", "Se requiere una asignación de oficina", "Office-scoped assignment required", true));
        return;
    }

    next();
};

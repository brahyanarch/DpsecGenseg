import { Request, Response, NextFunction } from "express";
import { UserValidator } from "./validation/user.validation";

export const validateUserRegister = (req: Request, res: Response, next: NextFunction) => {
    try {
        // Si la validación falla, lanza el error y el catch lo atrapa
        UserValidator.validateRegister(req.body);
        
        // Si pasa, continúa al controlador
        next();
    } catch (error) {
        if (error instanceof Error && "cCode" in error && error.cCode === "PASSWORD_CONFIRMATION_INVALID") {
            res.status(400).json({ nSuccess: false, error: { cCode: error.cCode, cMessage: error.message } });
            return;
        }
        // Pasamos el error al manejador de errores global
        next(error);
    }
};

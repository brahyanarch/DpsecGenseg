// src/modules/user/infrastructure/http/middlewares/validation/user.validation.ts
import { appError } from "../../../../domain/exceptions/app.Error";
interface UserRegisterData {
    cEmail: string;
    cPassword: string;
    cPasswordConfirm: unknown;
    cNombre: string;
    cDni?: string;
    cAPaterno?: string;
    cAMaterno?: string;
}
export class UserValidator {
    public static validateRegister(data: UserRegisterData) {
        if (typeof data.cPasswordConfirm !== "string" || data.cPasswordConfirm !== data.cPassword) {
            throw new appError("PASSWORD_CONFIRMATION_INVALID", "Password confirmation is invalid", "cPasswordConfirm must exactly match cPassword", true);
        }
        if (!data.cEmail || !data.cEmail.includes('@') || !data.cEmail.includes('.')) {
            throw new appError("","INVALID_FIELD", "cEmail", true);
        }
        if (!data.cPassword || data.cPassword.length < 5) {
            throw new appError("","INVALID_FIELD", "cPassword", true);
        }
        if (typeof data.cNombre !== "string" || !data.cNombre.trim()) {
            throw new appError("","INVALID_FIELD", "cNombre", true);
        }
        for (const field of ["cDni", "cAPaterno", "cAMaterno"] as const) {
            const value = data[field];
            if (value !== undefined && typeof value !== "string") {
                throw new appError("","INVALID_FIELD", field, true);
            }
        }
        const cDni = typeof data.cDni === "string" ? data.cDni.trim() : data.cDni;
        if (cDni && !/^\d{8}$/.test(cDni)) {
            throw new appError("","INVALID_LENGTH", "cDni", true);
        }
        return true; // Todo bien
    }
}

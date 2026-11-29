// src/modules/user/infrastructure/http/controllers/auth.controller.ts
import { Request, Response, NextFunction } from "express";
import { repoUserPrisma } from "../../repositories/repo.User.Prisma";
import { useLogin } from "../../../aplication/useCases/auth/use.Login";
import { useRegister } from "../../../aplication/useCases/auth/use.Register";
import { useAssignRole } from "../../../aplication/useCases/auth/use.AssignRole";
import { useUpdateUserStatus } from "../../../aplication/useCases/auth/use.UpdateUserStatus";
import { useUpdateProfileStatus } from "../../../aplication/useCases/auth/use.UpdateProfileStatus";
import { useSoftDeleteUser } from "../../../aplication/useCases/auth/use.SoftDeleteUser";
import { useSoftDeleteProfile } from "../../../aplication/useCases/auth/use.SoftDeleteProfile";
import { useGetMe } from "../../../aplication/useCases/auth/use.GetMe";
import { useSwitchAssignment } from "../../../aplication/useCases/auth/use.SwitchAssignment";
import { useGetUsers } from "../../../aplication/useCases/use.GetUsers";
import { UserMapper } from "../../mappers/User.Mapper";
import { UserFilter } from "../../../../../shared/types/user-filter";
import { AssignRoleDTO } from "../dto/dto.AssignRole";

import { appError } from "../../../domain/exceptions/app.Error";
import { useCreateInvitation } from "../../../aplication/useCases/auth/use.CreateInvitation";
import { issueInvitationRegistrationToken, useInvitationRegistration } from "../../../aplication/useCases/auth/use.InvitationRegistration";
import { usePasswordRecovery } from "../../../aplication/useCases/auth/use.PasswordRecovery";

type InvitationAcceptanceRequest = {
    token: string;
    cPassword: string;
    cPasswordConfirm: string;
    cNombre: string;
    cDni?: string;
    cAPaterno?: string;
    cAMaterno?: string;
};

type InvitationRegistrationRequest = Omit<InvitationAcceptanceRequest, "cPasswordConfirm">;

const invitationRequestError = (message: string): appError =>
    new appError("INVITATION_REQUEST_INVALID", message, message, true);

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

const validateInvitationTokenRequest = (body: unknown): string => {
    if (!isRecord(body) || Object.keys(body).some(key => key !== "token")) {
        throw invitationRequestError("Only a token is allowed");
    }
    if (typeof body.token !== "string" || !body.token.trim()) {
        throw invitationRequestError("A nonblank token is required");
    }
    return body.token;
};

const validateInvitationAcceptanceRequest = (body: unknown): InvitationRegistrationRequest => {
    const allowedKeys = ["token", "cPassword", "cPasswordConfirm", "cNombre", "cDni", "cAPaterno", "cAMaterno"];
    if (!isRecord(body)) throw invitationRequestError("Invitation acceptance data must be an object");
    if (Object.keys(body).some(key => !allowedKeys.includes(key))) {
        throw invitationRequestError("Invitation acceptance contains an unsupported field");
    }
    if (typeof body.token !== "string" || !body.token.trim()) {
        throw invitationRequestError("A nonblank token is required");
    }
    if (typeof body.cPassword !== "string" || body.cPassword.length < 5) {
        throw invitationRequestError("Password must contain at least 5 characters");
    }
    if (typeof body.cPasswordConfirm !== "string") {
        throw invitationRequestError("Password confirmation is required");
    }
    if (body.cPasswordConfirm !== body.cPassword) {
        throw new appError("INVITATION_PASSWORD_MISMATCH", "Password confirmation does not match", "Invitation password confirmation mismatch", true);
    }
    if (typeof body.cNombre !== "string" || !body.cNombre.trim()) {
        throw invitationRequestError("A nonblank name is required");
    }
    for (const field of ["cDni", "cAPaterno", "cAMaterno"] as const) {
        if (body[field] !== undefined && typeof body[field] !== "string") {
            throw invitationRequestError(`${field} must be a string`);
        }
    }
    if (typeof body.cDni === "string" && body.cDni.trim() !== "" && !/^\d{8}$/.test(body.cDni.trim())) {
        throw invitationRequestError("DNI must contain exactly 8 digits");
    }

    const { cPasswordConfirm: _confirmation, ...registrationData } = body as unknown as InvitationAcceptanceRequest;
    return registrationData;
};

export class AuthController {
    // Declaramos los casos de uso como propiedades privadas
    private readonly _loginUseCase: useLogin;
    private readonly _registerUseCase: useRegister;
    private readonly _assignRoleUseCase: useAssignRole;
    private readonly _updateUserStatusUseCase: useUpdateUserStatus;
    private readonly _updateProfileStatusUseCase: useUpdateProfileStatus;
    private readonly _softDeleteUserUseCase: useSoftDeleteUser;
    private readonly _softDeleteProfileUseCase: useSoftDeleteProfile;
    private readonly _getMeUseCase: useGetMe;
    private readonly _switchAssignmentUseCase: useSwitchAssignment;
    private readonly _getUsersUseCase: useGetUsers;
    private readonly _createInvitationUseCase = new useCreateInvitation();
    private readonly _invitationRegistrationUseCase = new useInvitationRegistration();
    private readonly _passwordRecoveryUseCase = new usePasswordRecovery();

    constructor() {
        // Centralizamos la creación de dependencias aquí
        const userRepo = new repoUserPrisma();
        this._loginUseCase = new useLogin(userRepo);
        this._registerUseCase = new useRegister(userRepo);
        this._assignRoleUseCase = new useAssignRole(userRepo);
        this._updateUserStatusUseCase = new useUpdateUserStatus(userRepo);
        this._updateProfileStatusUseCase = new useUpdateProfileStatus(userRepo);
        this._softDeleteUserUseCase = new useSoftDeleteUser(userRepo);
        this._softDeleteProfileUseCase = new useSoftDeleteProfile(userRepo);
        this._getMeUseCase = new useGetMe(userRepo);
        this._switchAssignmentUseCase = new useSwitchAssignment(userRepo);
        this._getUsersUseCase = new useGetUsers(userRepo);
    }

    public login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { cEmail, cPassword } = req.body;
            const result = await this._loginUseCase.execute(cEmail, cPassword, req.body.idActiveAssignment == null ? undefined : Number(req.body.idActiveAssignment));

            res.status(200).json({ nSuccess: true, data: result });
        } catch (error) {
            next(error);
        }
    };

    public register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { cEmail, cPassword, cNombre, cDni, cAPaterno, cAMaterno } = req.body;
            const result = await this._registerUseCase.execute(cEmail, cPassword, cNombre, cDni, cAPaterno, cAMaterno);

            res.status(201).json({ nSuccess: true, data: result });
        } catch (error) {
            if (error instanceof appError && error.cCode === "USER_DNI_CONFLICT") {
                res.status(409).json({ nSuccess: false, error: { cCode: error.cCode, cMessage: error.cUserMessage } });
                return;
            }
            next(error);
        }
    };

    public createInvitation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const result = await this._createInvitationUseCase.execute(req.body, (req as any).securityContext);
            res.status(201).json({ nSuccess: true, data: result });
        } catch (error) {
            if (error instanceof appError && error.cCode.startsWith("INVITATION_")) {
                const status = error.cCode === "INVITATION_INVALID" ? 400 : error.cCode === "INVITATION_FORBIDDEN" ? 403 : error.cCode === "INVITATION_ROLE_NOT_FOUND" || error.cCode === "INVITATION_OFFICE_NOT_FOUND" ? 404 : error.cCode === "INVITATION_EMAIL_FAILED" ? 502 : 409;
                res.status(status).json({ nSuccess: false, error: { cCode: error.cCode, cMessage: error.cUserMessage } });
                return;
            }
            next(error);
        }
    };

    public validateInvitation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const token = validateInvitationTokenRequest(req.body);
            const data = await this._invitationRegistrationUseCase.validate(token);
            res.status(200).json({ nSuccess: true, data });
        } catch (error) {
            this.respondInvitationError(error, res, next);
        }
    };

    public acceptInvitation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const registrationData = validateInvitationAcceptanceRequest(req.body);
            const result = await this._invitationRegistrationUseCase.accept(registrationData);
            const token = issueInvitationRegistrationToken(result);
            res.status(201).json({ idUser: result.idUser, token, message: "Registration completed successfully" });
        } catch (error) {
            this.respondInvitationError(error, res, next);
        }
    };

    public forgotPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            await this._passwordRecoveryUseCase.request(isRecord(req.body) ? req.body.cEmail : undefined);
            res.status(200).json({ nSuccess: true, cMessage: "If an eligible account exists, password recovery instructions will be sent." });
        } catch (error) {
            next(error);
        }
    };

    public resetPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const body = req.body;
            const keys = ["token", "cPassword", "cPasswordConfirm"];
            if (!isRecord(body) || Object.keys(body).some(key => !keys.includes(key)) ||
                typeof body.token !== "string" || !body.token.trim() ||
                typeof body.cPassword !== "string" || body.cPassword.length < 5 ||
                typeof body.cPasswordConfirm !== "string") {
                res.status(400).json({ nSuccess: false, error: { cCode: "PASSWORD_RESET_REQUEST_INVALID", cMessage: "Invalid password reset request." } });
                return;
            }
            if (body.cPassword !== body.cPasswordConfirm) {
                res.status(400).json({ nSuccess: false, error: { cCode: "PASSWORD_RESET_REQUEST_INVALID", cMessage: "Password confirmation does not match." } });
                return;
            }
            await this._passwordRecoveryUseCase.reset(body.token, body.cPassword);
            res.status(200).json({ nSuccess: true, cMessage: "Password reset successfully." });
        } catch (error) {
            if (error instanceof Error && error.message === "PASSWORD_RESET_TOKEN_INVALID") {
                res.status(400).json({ nSuccess: false, error: { cCode: "PASSWORD_RESET_TOKEN_INVALID", cMessage: "The password reset token is invalid or expired." } });
                return;
            }
            next(error);
        }
    };

    private respondInvitationError(error: unknown, res: Response, next: NextFunction): void {
        if (error instanceof appError && (error.cCode === "INVITATION_REQUEST_INVALID" || error.cCode === "INVITATION_PASSWORD_MISMATCH")) {
            res.status(400).json({ nSuccess: false, error: { cCode: error.cCode, cMessage: error.cUserMessage } });
            return;
        }
        if (error instanceof appError && error.cCode.startsWith("INVITATION_TOKEN_")) {
            const status = error.cCode.endsWith("INVALID") ? 404 : error.cCode.endsWith("USED") ? 409 : 410;
            res.status(status).json({ nSuccess: false, error: { cCode: error.cCode, cMessage: error.cUserMessage } });
            return;
        }
        if (error instanceof appError && (error.cCode === "USER_DNI_CONFLICT" || error.cCode === "USER_EMAIL_CONFLICT")) {
            res.status(409).json({ nSuccess: false, error: { cCode: error.cCode, cMessage: error.cUserMessage } });
            return;
        }
        next(error);
    }

    public assignRole = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const data: AssignRoleDTO = req.body;
            await this._assignRoleUseCase.execute(data);

            res.status(201).json({ nSuccess: true, cMessage: "Rol asignado correctamente" });
        } catch (error) {
            next(error);
        }
    };

    public updateUserStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const idUser = Number(req.params.idUser);
            const { lActivo } = req.body;

            await this._updateUserStatusUseCase.execute(idUser, lActivo);

            res.status(200).json({ nSuccess: true, cMessage: "Estado del usuario actualizado correctamente" });
        } catch (error) {
            next(error);
        }
    };

    public updateProfileStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const idUsuarioUni = Number(req.params.idUsuarioUni);
            const { lActivo } = req.body;
            
            //console.log(`[DEBUG] updateProfileStatus - Request: idUsuarioUni=${idUsuarioUni}, lActivo=${lActivo}`);

            await this._updateProfileStatusUseCase.execute(idUsuarioUni, lActivo);

            // console.log(`[DEBUG] updateProfileStatus - Success: profile ${idUsuarioUni} set to lActivo=${lActivo}`);
            res.status(200).json({ nSuccess: true, cMessage: "Estado del perfil actualizado correctamente" });
        } catch (error) {
            console.error(`[DEBUG] updateProfileStatus - Error:`, error);
            next(error);
        }
    };

    public softDeleteUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const idUser = Number(req.params.idUser);

            await this._softDeleteUserUseCase.execute(idUser);

            res.status(200).json({ nSuccess: true, cMessage: "Usuario eliminado correctamente" });
        } catch (error) {
            next(error);
        }
    };

    public softDeleteProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const idUsuarioUni = Number(req.params.idAssignment);

            await this._softDeleteProfileUseCase.execute(idUsuarioUni);

            res.status(200).json({ nSuccess: true, cMessage: "Perfil eliminado correctamente" });
        } catch (error) {
            next(error);
        }
    };

    public me = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const idUser = Number(req.user?.nId);

            if (!idUser) {
                throw new appError("40101", "Usuario no autenticado", "User not authenticated", true);
            }

            const result = await this._getMeUseCase.execute(idUser, req.user!);

            res.status(200).json({ nSuccess: true, data: result });
        } catch (error) {
            next(error);
        }
    };

    public getUsers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const securityContext = (req as any).securityContext;

            if (!securityContext) {
                throw new appError("40302", "Contexto de seguridad no resuelto", "Security context missing", true);
            }

            // Parámetros de filtros y paginación desde el query string
            const filter: UserFilter = {
                page: Number(req.query.page) || 1,
                limit: Number(req.query.limit) || 10,
                search: req.query.search as string,
                lActivo: req.query.lActivo ? req.query.lActivo === 'true' : undefined,
                sortBy: req.query.sortBy as string,
                sortOrder: (req.query.sortOrder as 'asc' | 'desc') || 'asc'
            };

            const result = await this._getUsersUseCase.execute(securityContext, filter);
            
            // Mapeamos la lista de usuarios para enviar la respuesta limpia
            const usersResponse = result.users.map(user => UserMapper.toResponse(user));

            res.status(200).json({ 
                nSuccess: true, 
                data: {
                    users: usersResponse,
                    total: result.total,
                    page: result.page,
                    totalPages: result.totalPages
                }
            });
        } catch (error) {
            next(error);
        }
    };


    public switchAssignment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const idUser = Number(req.user?.nId);
            const idActiveAssignment = req.body.idActiveAssignment;

            if (!idUser) {
                throw new appError("40101", "Usuario no autenticado", "User not authenticated", true);
            }
            if (idActiveAssignment == null || !Number.isFinite(Number(idActiveAssignment))) {
                throw new appError("40001", "Active assignment selector required", "Provide one valid idActiveAssignment", true);
            }
            const result = await this._switchAssignmentUseCase.execute(idUser, Number(idActiveAssignment));

            res.status(200).json({ nSuccess: true, data: result });
        } catch (error) {
            next(error);
        }
    };
}

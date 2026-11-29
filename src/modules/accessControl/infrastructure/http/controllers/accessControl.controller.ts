import { Request, Response, NextFunction } from "express";
import { repoAccessControlPrisma } from "../../repositories/repo.AccessControl.Prisma";
import { useCreateRole } from "../../../aplication/useCases/use.CreateRole";
import { useCreatePermission } from "../../../aplication/useCases/use.CreatePermission";
import { useGetRoles } from "../../../aplication/useCases/use.GetRoles";
import { useGetRoleById } from "../../../aplication/useCases/use.GetRoleById";
import { useUpdateRolePermissionStatus } from "../../../aplication/useCases/use.UpdateRolePermissionStatus";
import { useGetPermissions } from "../../../aplication/useCases/use.GetPermissions";
import { useUpdatePermission } from "../../../aplication/useCases/use.UpdatePermission";
import { appError } from "../../../../user/domain/exceptions/app.Error";

export class AccessControlController {
    private readonly _createRoleUseCase: useCreateRole;
    private readonly _createPermissionUseCase: useCreatePermission;
    private readonly _getRolesUseCase: useGetRoles;
    private readonly _getRoleByIdUseCase: useGetRoleById;
    private readonly _updateRolePermissionStatusUseCase: useUpdateRolePermissionStatus;
    private readonly _getPermissionsUseCase: useGetPermissions;
    private readonly _updatePermissionUseCase: useUpdatePermission;

    constructor() {
        const repo = new repoAccessControlPrisma();
        this._createRoleUseCase = new useCreateRole(repo);
        this._createPermissionUseCase = new useCreatePermission(repo);
        this._getRolesUseCase = new useGetRoles(repo);
        this._getRoleByIdUseCase = new useGetRoleById(repo);
        this._updateRolePermissionStatusUseCase = new useUpdateRolePermissionStatus(repo);
        this._getPermissionsUseCase = new useGetPermissions(repo);
        this._updatePermissionUseCase = new useUpdatePermission(repo);
    }

    public getRoles = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const securityContext = (req as any).securityContext;

            if (!securityContext) {
                throw new appError("50001", "Contexto de seguridad no resuelto", "Security context missing", true);
            }

            const page = Number(req.query.page) || 1;
            const limit = Number(req.query.limit) || 10;

            const result = await this._getRolesUseCase.execute(securityContext, page, limit);

            res.status(200).json({ 
                nSuccess: true, 
                data: {
                    roles: result.roles,
                    total: result.total,
                    page: result.page,
                    totalPages: result.totalPages
                }
            });
        } catch (error) {
            next(error);
        }
    };

    public getPermissions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const securityContext = (req as any).securityContext;

            if (!securityContext) {
                throw new appError("50001", "Contexto de seguridad no resuelto", "Security context missing", true);
            }

            const page = Number(req.query.page ?? 1);
            const limit = Number(req.query.limit ?? 10);

            if (!Number.isSafeInteger(page) || page < 1) {
                throw new appError("40001", "El parametro page debe ser un entero positivo", "page must be a positive integer", true);
            }

            if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
                throw new appError("40001", "El parametro limit debe ser un entero entre 1 y 100", "limit must be an integer between 1 and 100", true);
            }

            const search = typeof req.query.search === "string" && req.query.search.trim() !== ""
                ? req.query.search.trim()
                : undefined;

            let lActivo: boolean | undefined;
            const lActivoRaw = req.query.lActivo;

            if (lActivoRaw !== undefined) {
                if (lActivoRaw !== "true" && lActivoRaw !== "false") {
                    throw new appError("40001", "El filtro lActivo debe ser true o false", "lActivo query must be 'true' or 'false'", true);
                }
                lActivo = lActivoRaw === "true";
            }

            const result = await this._getPermissionsUseCase.execute(securityContext, page, limit, search, lActivo);

            res.status(200).json({
                nSuccess: true,
                data: result
            });
        } catch (error) {
            next(error);
        }
    };

    public getRoleById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const securityContext = (req as any).securityContext;

            if (!securityContext) {
                throw new appError("50001", "Contexto de seguridad no resuelto", "Security context missing", true);
            }

            const idRol = this.parsePositiveInt(req.params.idRol, "idRol");
            const result = await this._getRoleByIdUseCase.execute(securityContext, idRol);

            res.status(200).json({
                nSuccess: true,
                data: result
            });
        } catch (error) {
            next(error);
        }
    };

    public updateRolePermission = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const securityContext = (req as any).securityContext;

            if (!securityContext) {
                throw new appError("50001", "Contexto de seguridad no resuelto", "Security context missing", true);
            }

            const idRol = this.parsePositiveInt(req.params.idRol, "idRol");
            const idPermiso = this.parsePositiveInt(req.params.idPermiso, "idPermiso");
            const body = req.body;

            if (!body || typeof body !== "object" || Array.isArray(body)) {
                throw new appError("40001", "Cuerpo de solicitud no valido", "Request body must be an object", true);
            }

            const keys = Object.keys(body);
            if (keys.length !== 1 || keys[0] !== "lActivo") {
                throw new appError("40001", "Solo se permite enviar el campo lActivo", "Only lActivo is allowed in the request body", true);
            }

            if (typeof body.lActivo !== "boolean") {
                throw new appError("40001", "El campo lActivo debe ser booleano", "lActivo must be a boolean", true);
            }

            const result = await this._updateRolePermissionStatusUseCase.execute(securityContext, idRol, idPermiso, body.lActivo);

            res.status(200).json({
                nSuccess: true,
                data: result
            });
        } catch (error) {
            next(error);
        }
    };

    public updatePermission = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const securityContext = (req as any).securityContext;

            if (!securityContext) {
                throw new appError("50001", "Contexto de seguridad no resuelto", "Security context missing", true);
            }

            const idPermiso = this.parsePositiveInt(req.params.idPermiso, "idPermiso");
            const body = req.body;

            if (!body || typeof body !== "object" || Array.isArray(body)) {
                throw new appError("40001", "Cuerpo de solicitud no valido", "Request body must be an object", true);
            }

            const keys = Object.keys(body);

            if (keys.length === 0) {
                throw new appError("40001", "Debe enviar al menos un campo editable", "At least one editable field is required", true);
            }

            if (keys.some(key => key !== "cAbrevPermiso" && key !== "lActivo")) {
                throw new appError("40001", "Solo se permite modificar cAbrevPermiso y lActivo", "Only cAbrevPermiso and lActivo are editable", true);
            }

            const data: { cAbrevPermiso?: string | null, lActivo?: boolean } = {};

            if ("cAbrevPermiso" in body) {
                const raw = body.cAbrevPermiso;

                if (raw !== null && typeof raw !== "string") {
                    throw new appError("40001", "cAbrevPermiso debe ser texto o null", "cAbrevPermiso must be a string or null", true);
                }

                const trimmed = typeof raw === "string" ? raw.trim() : null;

                if (trimmed !== null && trimmed.length > 50) {
                    throw new appError("40001", "cAbrevPermiso no puede superar los 50 caracteres", "cAbrevPermiso max length is 50", true);
                }

                data.cAbrevPermiso = trimmed === "" ? null : trimmed;
            }

            if ("lActivo" in body) {
                if (typeof body.lActivo !== "boolean") {
                    throw new appError("40001", "El campo lActivo debe ser booleano", "lActivo must be a boolean", true);
                }
                data.lActivo = body.lActivo;
            }

            const result = await this._updatePermissionUseCase.execute(securityContext, idPermiso, data);

            res.status(200).json({
                nSuccess: true,
                data: result
            });
        } catch (error) {
            next(error);
        }
    };

    public createRole = async (req: Request, res: Response, next: NextFunction): Promise<void> => {

        try {
            const data = req.body;
            await this._createRoleUseCase.execute(data);
            res.status(201).json({ nSuccess: true, cMessage: "Rol creado y asociado a todos los permisos vigentes correctamente" });
        } catch (error) {
            next(error);
        }
    };

    public createPermission = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const data = req.body;
            await this._createPermissionUseCase.execute(data);
            res.status(201).json({ nSuccess: true, cMessage: "Permiso creado y asociado a todos los roles vigentes correctamente" });
        } catch (error) {
            next(error);
        }
    };

    private parsePositiveInt(value: string, field: string): number {
        const id = Number(value);
        if (!Number.isSafeInteger(id) || id <= 0) {
            throw new appError("40001", `El campo ${field} no es un entero positivo`, `${field} must be a positive integer`, true);
        }
        return id;
    }
}

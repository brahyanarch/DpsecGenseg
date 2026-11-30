import { Request, Response, NextFunction } from "express";
import { SecurityContext } from "../../../../../shared/types/security";
import { appError } from "../../../../user/domain/exceptions/app.Error";
import { useGetOwnOffice } from "../../../aplication/useCases/use.GetOwnOffice";
import { useGetOwnOfficeById } from "../../../aplication/useCases/use.GetOwnOfficeById";
import { useCreateOffice } from "../../../aplication/useCases/use.CreateOffice";
import { useUpdateOwnOffice } from "../../../aplication/useCases/use.UpdateOwnOffice";
import { useUpdateOfficeStatus } from "../../../aplication/useCases/use.UpdateOfficeStatus";
import { useGetOfficeAssignments } from "../../../aplication/useCases/use.GetOfficeAssignments";
import { useGetOfficeInvitations } from "../../../aplication/useCases/use.GetOfficeInvitations";
import { repoOfficePrisma } from "../../repositories/repo.Office.Prisma";

export class OfficeController {
    private readonly getOwnOffice = new useGetOwnOffice(new repoOfficePrisma());
    private readonly getOwnOfficeById = new useGetOwnOfficeById(new repoOfficePrisma());
    private readonly updateOwnOffice = new useUpdateOwnOffice(new repoOfficePrisma());
    private readonly updateOfficeStatus = new useUpdateOfficeStatus(new repoOfficePrisma());
    private readonly createOffice = new useCreateOffice(new repoOfficePrisma());
    private readonly getOfficeAssignments = new useGetOfficeAssignments(new repoOfficePrisma());
    private readonly getOfficeInvitations = new useGetOfficeInvitations(new repoOfficePrisma());

    create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const context = this.context(req);

            if (!context.permissions.includes("ADM_SYS_PRINCIPAL")) {
                throw new appError("40301", "No tienes el permiso necesario: ADM_SYS_PRINCIPAL", "Missing permission: ADM_SYS_PRINCIPAL", true);
            }

            const body = req.body;

            if (!body || typeof body !== "object" || Array.isArray(body)) {
                throw new appError("40001", "Cuerpo de solicitud no valido", "Request body must be an object", true);
            }

            const keys = Object.keys(body);

            if (keys.some(key => key !== "cNombreOficina" && key !== "cAbrevOficina")) {
                throw new appError("40001", "Solo se permite enviar nombre y abreviatura", "Only office name and abbreviation are allowed", true);
            }

            const cNombreOficina = typeof body.cNombreOficina === "string" ? body.cNombreOficina.trim() : "";
            const cAbrevOficina = typeof body.cAbrevOficina === "string" ? body.cAbrevOficina.trim() : "";

            if (!cNombreOficina || !cAbrevOficina) {
                throw new appError("40001", "Nombre y abreviatura son obligatorios", "Office name and abbreviation are required", true);
            }

            if (cNombreOficina.length > 100) {
                throw new appError("40001", "cNombreOficina no puede superar los 100 caracteres", "cNombreOficina max length is 100", true);
            }

            if (cAbrevOficina.length > 20) {
                throw new appError("40001", "cAbrevOficina no puede superar los 20 caracteres", "cAbrevOficina max length is 20", true);
            }

            const data = await this.createOffice.execute({ cNombreOficina, cAbrevOficina });
            res.status(201).json({ nSuccess: true, data });
        } catch (error) {
            if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
                res.status(409).json({ nSuccess: false, error: { cCode: "40901", cMessage: "Ya existe una oficina con ese nombre", cTechnicalDetails: "Unique constraint on cNombreOficina" } });
                return;
            }
            next(error);
        }
    };

    private context(req: Request): SecurityContext {
        const context = (req as any).securityContext as SecurityContext | undefined;
        if (!context) throw new appError("50001", "Contexto de seguridad no resuelto", "Security context missing", true);
        return context;
    }

    list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { page, limit } = this.parsePagination(req);
            const lActivo = this.parseOptionalBoolean(req.query.lActivo, "lActivo");
            const search = typeof req.query.search === "string" && req.query.search.trim() !== ""
                ? req.query.search.trim()
                : undefined;

            res.status(200).json({ nSuccess: true, data: await this.getOwnOffice.execute(this.context(req), page, limit, search, lActivo) });
        } catch (error) { next(error); }
    };

    getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const idOficina = this.parseId(req.params.idOficina);
            res.status(200).json({ nSuccess: true, data: await this.getOwnOfficeById.execute(this.context(req), idOficina) });
        } catch (error) { next(error); }
    };

    getAssignments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const idOficina = this.parseId(req.params.idOficina);
            const { page, limit } = this.parsePagination(req);
            const lActivo = this.parseOptionalBoolean(req.query.lActivo, "lActivo");
            const search = typeof req.query.search === "string" && req.query.search.trim() !== ""
                ? req.query.search.trim()
                : undefined;

            const result = await this.getOfficeAssignments.execute(this.context(req), idOficina, page, limit, lActivo, search);
            res.status(200).json({ nSuccess: true, data: result });
        } catch (error) { next(error); }
    };

    getInvitations = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const idOficina = this.parseId(req.params.idOficina);
            const { page, limit } = this.parsePagination(req);
            const estadoRaw = req.query.estado;

            if (estadoRaw !== undefined && estadoRaw !== "pendiente" && estadoRaw !== "usada" && estadoRaw !== "expirada") {
                throw new appError("40001", "El filtro estado debe ser pendiente, usada o expirada", "estado query must be 'pendiente', 'usada' or 'expirada'", true);
            }

            const result = await this.getOfficeInvitations.execute(this.context(req), idOficina, page, limit, estadoRaw as any);
            res.status(200).json({ nSuccess: true, data: result });
        } catch (error) { next(error); }
    };

    update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const idOficina = this.parseId(req.params.idOficina);
            const body = req.body;
            if (!body || typeof body !== "object" || Array.isArray(body)) {
                throw new appError("40001", "Cuerpo de solicitud no válido", "Request body must be an object", true);
            }
            const keys = Object.keys(body);
            if (keys.some(key => key !== "cNombreOficina" && key !== "cAbrevOficina")) {
                throw new appError("40001", "Solo se permite modificar nombre y abreviatura", "Only office name and abbreviation are editable", true);
            }
            res.status(200).json({ nSuccess: true, data: await this.updateOwnOffice.execute(this.context(req), idOficina, body) });
        } catch (error) { next(error); }
    };

    updateStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const idOficina = this.parseId(req.params.idOficina);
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

            const office = await this.updateOfficeStatus.execute(this.context(req), idOficina, body.lActivo);

            res.status(200).json({ nSuccess: true, data: office });
        } catch (error) { next(error); }
    };

    private parsePagination(req: Request): { page: number, limit: number } {
        const page = Number(req.query.page ?? 1);
        const limit = Number(req.query.limit ?? 10);

        if (!Number.isSafeInteger(page) || page < 1) {
            throw new appError("40001", "El parametro page debe ser un entero positivo", "page must be a positive integer", true);
        }

        if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
            throw new appError("40001", "El parametro limit debe ser un entero entre 1 y 100", "limit must be an integer between 1 and 100", true);
        }

        return { page, limit };
    }

    private parseOptionalBoolean(value: unknown, field: string): boolean | undefined {
        if (value === undefined) {
            return undefined;
        }

        if (value !== "true" && value !== "false") {
            throw new appError("40001", `El filtro ${field} debe ser true o false`, `${field} query must be 'true' or 'false'`, true);
        }

        return value === "true";
    }

    private parseId(value: string): number {
        const id = Number(value);
        if (!Number.isSafeInteger(id) || id <= 0) {
            throw new appError("40001", "Identificador de oficina no válido", "idOficina must be a positive integer", true);
        }
        return id;
    }
}

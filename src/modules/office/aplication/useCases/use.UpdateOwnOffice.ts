import { appError } from "../../../user/domain/exceptions/app.Error";
import { SecurityContext } from "../../../../shared/types/security";
import { UpdateOfficeData } from "../../domain/entities/ent.Office";
import { portOfficeRepository } from "../../domain/repositories/port.Office.Repository";

export class useUpdateOwnOffice {
    constructor(private readonly repo: portOfficeRepository) {}

    async execute(context: SecurityContext, idOficina: number, data: UpdateOfficeData) {
        const isGlobal = context.idOficina === null;

        if (isGlobal) {
            this.ensurePermission(context, "ADM_SYS_PRINCIPAL");
        } else {
            this.ensurePermission(context, "EDITAR_OFICINA_PROPIA");

            if (context.idOficina !== idOficina) {
                throw new appError("40301", "No puedes modificar esta oficina", "Office is outside the university profile scope", true);
            }
        }

        const changes: UpdateOfficeData = {};

        if (data.cNombreOficina !== undefined) {
            if (typeof data.cNombreOficina !== "string" || !data.cNombreOficina.trim()) {
                throw new appError("40001", "El nombre de oficina no es valido", "cNombreOficina must be a non-empty string", true);
            }
            changes.cNombreOficina = data.cNombreOficina.trim();
        }

        if (data.cAbrevOficina !== undefined) {
            if (typeof data.cAbrevOficina !== "string" || !data.cAbrevOficina.trim()) {
                throw new appError("40001", "La abreviatura de oficina no es valida", "cAbrevOficina must be a non-empty string", true);
            }
            changes.cAbrevOficina = data.cAbrevOficina.trim();
        }

        if (Object.keys(changes).length === 0) {
            throw new appError("40001", "Debes indicar nombre o abreviatura", "At least one editable office field is required", true);
        }

        const office = isGlobal
            ? await this.repo.updateOfficeById(idOficina, changes)
            : await this.repo.updateOwnOffice(context, idOficina, changes);

        if (!office) {
            throw new appError("40401", "Oficina no encontrada", "Office not found", true);
        }

        return office;
    }

    private ensurePermission(context: SecurityContext, permission: string): void {
        if (!context.permissions.includes(permission)) {
            throw new appError("40301", `No tienes el permiso necesario: ${permission}`, `Missing permission: ${permission}`, true);
        }
    }
}

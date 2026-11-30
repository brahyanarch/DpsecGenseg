import { appError } from "../../../user/domain/exceptions/app.Error";
import { SecurityContext } from "../../../../shared/types/security";
import { portOfficeRepository } from "../../domain/repositories/port.Office.Repository";

export class useGetOwnOfficeById {
    constructor(private readonly repo: portOfficeRepository) {}

    async execute(context: SecurityContext, idOficina: number) {
        if (context.idOficina !== null) {
            this.ensurePermission(context, "VER_OFICINA_PROPIA");
            this.ensureOwnership(context, idOficina);
        } else {
            this.ensurePermission(context, "ADM_SYS_PRINCIPAL");
        }

        const office = await this.repo.findOfficeWithCountsById(idOficina);

        if (!office || (context.idOficina !== null && !office.lActivo)) {
            throw new appError("40401", "Oficina no encontrada", "Active profile office not found", true);
        }

        return office;
    }

    private ensurePermission(context: SecurityContext, permission: string): void {
        if (!context.permissions.includes(permission)) {
            throw new appError("40301", `No tienes el permiso necesario: ${permission}`, `Missing permission: ${permission}`, true);
        }
    }

    private ensureOwnership(context: SecurityContext, idOficina: number): void {
        if (context.idOficina == null || context.idOficina !== idOficina) {
            throw new appError("40301", "No puedes acceder a esta oficina", "Office is outside the university profile scope", true);
        }
    }
}

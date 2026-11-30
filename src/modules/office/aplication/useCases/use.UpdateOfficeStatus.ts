import { appError } from "../../../user/domain/exceptions/app.Error";
import { SecurityContext } from "../../../../shared/types/security";
import { portOfficeRepository } from "../../domain/repositories/port.Office.Repository";

export class useUpdateOfficeStatus {
    constructor(private readonly repo: portOfficeRepository) {}

    async execute(context: SecurityContext, idOficina: number, lActivo: boolean) {
        if (!context.permissions.includes("ADM_SYS_PRINCIPAL")) {
            throw new appError("40301", "No tienes el permiso necesario: ADM_SYS_PRINCIPAL", "Missing permission: ADM_SYS_PRINCIPAL", true);
        }

        const result = await this.repo.updateOfficeStatus(idOficina, lActivo);

        if (result.outcome === "not_found") {
            throw new appError("40401", "Oficina no encontrada", `Office ${idOficina} not found or not current`, true);
        }

        if (result.outcome === "blocked") {
            throw new appError(
                "40901",
                `La oficina tiene ${result.nAsignaciones} asignaciones activas. Reasigne a esos usuarios antes de desactivarla.`,
                `Office ${idOficina} has ${result.nAsignaciones} active assignments`,
                true
            );
        }

        return result.office;
    }
}

import { appError } from "../../../user/domain/exceptions/app.Error";
import { SecurityContext } from "../../../../shared/types/security";
import { portOfficeRepository } from "../../domain/repositories/port.Office.Repository";

export class useGetOfficeAssignments {
    constructor(private readonly repo: portOfficeRepository) {}

    async execute(context: SecurityContext, idOficina: number, page: number, limit: number, lActivo?: boolean, search?: string) {
        if (!context.permissions.includes("ADM_SYS_PRINCIPAL")) {
            throw new appError("40301", "No tienes el permiso necesario: ADM_SYS_PRINCIPAL", "Missing permission: ADM_SYS_PRINCIPAL", true);
        }

        if (!(await this.repo.officeExists(idOficina))) {
            throw new appError("40401", "Oficina no encontrada", `Office ${idOficina} not found or not current`, true);
        }

        const skip = (page - 1) * limit;
        const { asignaciones, total } = await this.repo.findOfficeAssignmentsPage(idOficina, skip, limit, lActivo, search);

        return { asignaciones, total, page, totalPages: Math.ceil(total / limit) };
    }
}

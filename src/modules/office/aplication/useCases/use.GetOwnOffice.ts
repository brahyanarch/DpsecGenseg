import { appError } from "../../../user/domain/exceptions/app.Error";
import { SecurityContext } from "../../../../shared/types/security";
import { portOfficeRepository } from "../../domain/repositories/port.Office.Repository";

export class useGetOwnOffice {
    constructor(private readonly repo: portOfficeRepository) {}

    async execute(context: SecurityContext, page: number, limit: number, search?: string, lActivo?: boolean) {
        if (context.idOficina !== null) {
            this.ensurePermission(context, "LISTAR_OFICINAS");
            const office = await this.repo.findOfficeWithCountsById(context.idOficina);

            if (!office) throw new appError("40401", "Oficina no encontrada", "Active profile office not found", true);

            return { oficinas: [office], total: 1, page: 1, totalPages: 1 };
        }

        this.ensurePermission(context, "ADM_SYS_PRINCIPAL");

        const skip = (page - 1) * limit;
        const { oficinas, total } = await this.repo.findOfficesPage(skip, limit, search, lActivo);

        return { oficinas, total, page, totalPages: Math.ceil(total / limit) };
    }

    private ensurePermission(context: SecurityContext, permission: string): void {
        if (!context.permissions.includes(permission)) {
            throw new appError("40301", `No tienes el permiso necesario: ${permission}`, `Missing permission: ${permission}`, true);
        }
    }
}

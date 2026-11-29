import { appError } from "../../../user/domain/exceptions/app.Error";
import { SecurityContext } from "../../../../shared/types/security";
import { portOfficeRepository } from "../../domain/repositories/port.Office.Repository";

export class useGetOwnOffice {
    constructor(private readonly repo: portOfficeRepository) {}

    async execute(context: SecurityContext) {
        if (context.idOficina !== null) {
            this.ensurePermission(context, "LISTAR_OFICINAS");
            const office = await this.repo.findOwnOffice(context);
            if (!office) throw new appError("40401", "Oficina no encontrada", "Active profile office not found", true);
            return [office];
        }
        this.ensurePermission(context, "ADM_SYS_PRINCIPAL");
        return this.repo.findActiveOffices();
    }

    private ensurePermission(context: SecurityContext, permission: string): void {
        if (!context.permissions.includes(permission)) {
            throw new appError("40301", `No tienes el permiso necesario: ${permission}`, `Missing permission: ${permission}`, true);
        }
    }
}

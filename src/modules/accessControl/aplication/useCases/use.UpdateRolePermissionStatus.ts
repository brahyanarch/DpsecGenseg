import { portAccessControlRepository } from "../../domain/repositories/port.AccessControl.Repository";
import { SecurityContext } from "../../../../shared/types/security";
import { appError } from "../../../user/domain/exceptions/app.Error";

export class useUpdateRolePermissionStatus {
    constructor(private readonly _repo: portAccessControlRepository) {}

    public async execute(_context: SecurityContext, idRol: number, idPermiso: number, lActivo: boolean): Promise<{ idRol: number, idPermiso: number, lActivo: boolean }> {
        const result = await this._repo.updateRolePermissionStatus(idRol, idPermiso, lActivo);

        if (!result) {
            throw new appError("40401", "Rol o permiso no encontrado", `Role ${idRol} or permission ${idPermiso} not found, inactive or not current`, true);
        }

        return result;
    }
}

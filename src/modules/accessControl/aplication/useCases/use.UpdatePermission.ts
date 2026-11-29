import { portAccessControlRepository } from "../../domain/repositories/port.AccessControl.Repository";
import { SecurityContext } from "../../../../shared/types/security";
import { appError } from "../../../user/domain/exceptions/app.Error";

export class useUpdatePermission {
    constructor(private readonly _repo: portAccessControlRepository) {}

    public async execute(_context: SecurityContext, idPermiso: number, data: { cAbrevPermiso?: string | null, lActivo?: boolean }): Promise<{ idPermiso: number, cNombrePermiso: string, cAbrevPermiso: string | null, lActivo: boolean, lVigente: boolean }> {
        const result = await this._repo.updatePermission(idPermiso, data);

        if (!result) {
            throw new appError("40401", "Permiso no encontrado", `Permission ${idPermiso} not found or not current`, true);
        }

        return result;
    }
}

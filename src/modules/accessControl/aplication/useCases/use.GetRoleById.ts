import { portAccessControlRepository } from "../../domain/repositories/port.AccessControl.Repository";
import { SecurityContext } from "../../../../shared/types/security";
import { appError } from "../../../user/domain/exceptions/app.Error";

export class useGetRoleById {
    constructor(private readonly _repo: portAccessControlRepository) {}

    public async execute(_context: SecurityContext, idRol: number): Promise<{
        idRol: number;
        cNombreRol: string;
        cAbrevRol: string | null;
        lActivo: boolean;
        lVigente: boolean;
        permisos: { idPermiso: number | null, cNombrePermiso: string, cAbrevPermiso: string | null, lActivo: boolean, lVigente: boolean }[];
        totalPermisos: number;
        totalActivos: number;
    }> {
        const result = await this._repo.findRoleByIdWithPermissions(idRol);

        if (!result) {
            throw new appError("40401", "Rol no encontrado", `Role ${idRol} not found, inactive or not current`, true);
        }

        return {
            idRol: result.rol.idRol as number,
            cNombreRol: result.rol.cNombreRol,
            cAbrevRol: result.rol.cAbrevRol,
            lActivo: result.rol.lActivo,
            lVigente: result.rol.lVigente,
            permisos: result.permisos.map(({ permiso, lActivo }) => ({
                idPermiso: permiso.idPermiso,
                cNombrePermiso: permiso.cNombrePermiso,
                cAbrevPermiso: permiso.cAbrevPermiso,
                lActivo,
                lVigente: permiso.lVigente
            })),
            totalPermisos: result.permisos.length,
            totalActivos: result.permisos.filter(({ lActivo }) => lActivo).length
        };
    }
}

import { portAccessControlRepository } from "../../domain/repositories/port.AccessControl.Repository";
import { SecurityContext } from "../../../../shared/types/security";

export class useGetPermissions {
    constructor(private readonly _repo: portAccessControlRepository) {}

    public async execute(context: SecurityContext, page: number, limit: number, search?: string, lActivo?: boolean): Promise<{
        permissions: { idPermiso: number | null, cNombrePermiso: string, cAbrevPermiso: string | null, lActivo: boolean, lVigente: boolean, nRoles: number }[];
        total: number;
        page: number;
        totalPages: number;
    }> {
        const skip = (page - 1) * limit;

        const { permisos, total } = await this._repo.findPermissionsWithScope(context, skip, limit, search, lActivo);

        return {
            permissions: permisos.map(({ permiso, nRoles }) => ({
                idPermiso: permiso.idPermiso,
                cNombrePermiso: permiso.cNombrePermiso,
                cAbrevPermiso: permiso.cAbrevPermiso,
                lActivo: permiso.lActivo,
                lVigente: permiso.lVigente,
                nRoles
            })),
            total,
            page,
            totalPages: Math.ceil(total / limit)
        };
    }
}

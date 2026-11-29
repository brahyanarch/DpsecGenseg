import { entRol } from "../entities/ent.Rol";
import { entPermiso } from "../entities/ent.Permiso";
import { SecurityContext } from "../../../../shared/types/security";

export interface portAccessControlRepository {
    createRole(rol: entRol): Promise<void>;
    createPermission(permiso: entPermiso): Promise<void>;
    findValidPermissions(): Promise<entPermiso[]>;
    findValidRoles(): Promise<entRol[]>;
    findRolesWithScope(context: SecurityContext, skip: number, take: number): Promise<{ roles: entRol[], total: number }>;
    findRoleByIdWithPermissions(idRol: number): Promise<{ rol: entRol, permisos: { permiso: entPermiso, lActivo: boolean }[] } | null>;
    updateRolePermissionStatus(idRol: number, idPermiso: number, lActivo: boolean): Promise<{ idRol: number, idPermiso: number, lActivo: boolean } | null>;
    findPermissionsWithScope(context: SecurityContext, skip: number, take: number, search?: string, lActivo?: boolean): Promise<{ permisos: { permiso: entPermiso, nRoles: number }[], total: number }>;
    updatePermission(idPermiso: number, data: { cAbrevPermiso?: string | null, lActivo?: boolean }): Promise<{ idPermiso: number, cNombrePermiso: string, cAbrevPermiso: string | null, lActivo: boolean, lVigente: boolean } | null>;
}

// src/domain/entities/ent.User.ts

export interface UserRoleAssignment {
    idRol: number;
    cNombreRol: string;
    idOficina: number | null;
    cNombreOficina: string | null;
    idUserRoleAssignment: number;
    dExpiresAt: Date | null;
    lActivo: boolean;
    lVigente: boolean;
}

export interface Permission {
    idPermiso: number;
    cNombrePermiso: string;
}

export class entUser {
    constructor(
        private readonly _idUser: number,
        private readonly _cEmail: string,
        private readonly _cPassword: string | null,
        private readonly _cNombre: string | null,
        private readonly _assignments: UserRoleAssignment[],
        private readonly _permissions: Permission[],
        private readonly _idActiveAssignment: number | null = null,
        private readonly _lVigente: boolean = true,
        private readonly _lActivo: boolean = true,
        private readonly _nFailedAttempts: number = 0,
        private readonly _dLastFailedAttempt: Date | null = null,
        private readonly _assignmentPermissions: { id: number; permissions: Permission[] }[] = [],
        private readonly _cDni: string | null = null,
        private readonly _cAPaterno: string | null = null,
        private readonly _cAMaterno: string | null = null
    ) {}

    // ESTÁNDAR: Métodos de acceso (Getters explícitos)
    public getId(): number { return this._idUser; }
    public getEmail(): string { return this._cEmail; }
    public getNombre(): string | null { return this._cNombre; }
    public getCPassword(): string | null { return this._cPassword; }
    public getCDni(): string | null { return this._cDni; }
    public getCAPaterno(): string | null { return this._cAPaterno; }
    public getCAMaterno(): string | null { return this._cAMaterno; }
    public getIdActiveAssignment(): number | null { return this._idActiveAssignment; }
    public isVigente(): boolean { return this._lVigente; }
    public isActivo(): boolean { return this._lActivo; }
    public verifyAssignment(id: number): boolean {
        return this._assignments.some(a => a.idUserRoleAssignment === id && a.lActivo && a.lVigente && (!a.dExpiresAt || a.dExpiresAt > new Date()));
    }
    // Regla de negocio: ¿Tiene rol activo?
    public hasActiveRole(idOficina: number, nombreRol: string): boolean {
        return this._assignments.some(assignment =>
            assignment.idOficina === idOficina &&
            assignment.cNombreRol === nombreRol &&
            assignment.lActivo && assignment.lVigente &&
            (assignment.dExpiresAt === null || assignment.dExpiresAt > new Date())
        );
    }

    public getAssignments(): UserRoleAssignment[] {
        return [...this._assignments];
    }

    public getPermissions(): Permission[] {
        return [...this._permissions];
    }

    public getAssignment(idAssignment?: number | null): UserRoleAssignment | null {
        if (idAssignment == null || !this.verifyAssignment(idAssignment)) return null;
        return this._assignments.find(item => item.idUserRoleAssignment === idAssignment) ?? null;
    }

    public getPermissionsForAssignment(idAssignment?: number | null): Permission[] {
        if (idAssignment == null || !this.verifyAssignment(idAssignment)) return [];
        return [...(this._assignmentPermissions.find(item => item.id === idAssignment)?.permissions ?? [])];
    }
}

export interface Office {
    idOficina: number;
    cNombreOficina: string;
    cAbrevOficina: string;
    lActivo: boolean;
    lVigente: boolean;
    dCreatedAt: Date;
    dUpdatedAt: Date | null;
}

export interface UpdateOfficeData {
    cNombreOficina?: string;
    cAbrevOficina?: string;
}

export interface CreateOfficeData {
    cNombreOficina: string;
    cAbrevOficina: string;
}

export interface OfficeListItem extends Office {
    nUsuariosAsignados: number;
    nInvitacionesPendientes: number;
    nInvitacionesUsadas: number;
}

export type OfficeStatusResult =
    | { outcome: "not_found" }
    | { outcome: "blocked", nAsignaciones: number }
    | { outcome: "updated", office: Office };

export interface OfficeAssignmentListItem {
    idUserRoleAssignment: number;
    idUser: number;
    cEmail: string;
    cNombre: string | null;
    idRol: number;
    cNombreRol: string;
    lActivo: boolean;
    lVigente: boolean;
    dExpiresAt: Date | null;
}

export type OfficeInvitationState = "pendiente" | "usada" | "expirada";

export interface OfficeInvitationListItem {
    idInvitation: number;
    cEmail: string;
    idRol: number;
    cNombreRol: string;
    dExpiresAt: Date;
    lIsUsed: boolean;
    lPendiente: boolean;
    dCreatedAt: Date;
}

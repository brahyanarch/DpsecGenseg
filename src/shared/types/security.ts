export interface SecurityContext {
    idOficina: number | null;
    idRol: number;
    cNombreRol: string;
    permissions: string[];
}

export interface SecurityContext {
    idOficina: number | null;
    idRol: number;
    cNombreRol: string;
    cTipoRol?: 'UNIVERSIDAD' | 'SISTEMA';
    permissions: string[];
}

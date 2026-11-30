import { SecurityContext } from "../../../../shared/types/security";
import { CreateOfficeData, Office, OfficeAssignmentListItem, OfficeInvitationListItem, OfficeInvitationState, OfficeListItem, OfficeStatusResult, UpdateOfficeData } from "../entities/ent.Office";

export interface portOfficeRepository {
    createOffice(data: CreateOfficeData): Promise<Office>;
    findOwnOffice(context: SecurityContext): Promise<Office | null>;
    findActiveOffices(): Promise<Office[]>;
    findOwnOfficeById(context: SecurityContext, idOficina: number): Promise<Office | null>;
    findActiveOfficeById(idOficina: number): Promise<Office | null>;
    updateOwnOffice(context: SecurityContext, idOficina: number, data: UpdateOfficeData): Promise<Office | null>;
    findOfficesPage(skip: number, take: number, search?: string, lActivo?: boolean): Promise<{ oficinas: OfficeListItem[], total: number }>;
    findOfficeWithCountsById(idOficina: number): Promise<OfficeListItem | null>;
    updateOfficeById(idOficina: number, data: UpdateOfficeData): Promise<Office | null>;
    updateOfficeStatus(idOficina: number, lActivo: boolean): Promise<OfficeStatusResult>;
    officeExists(idOficina: number): Promise<boolean>;
    findOfficeAssignmentsPage(idOficina: number, skip: number, take: number, lActivo?: boolean, search?: string): Promise<{ asignaciones: OfficeAssignmentListItem[], total: number }>;
    findOfficeInvitationsPage(idOficina: number, skip: number, take: number, estado?: OfficeInvitationState): Promise<{ invitaciones: OfficeInvitationListItem[], total: number }>;
}

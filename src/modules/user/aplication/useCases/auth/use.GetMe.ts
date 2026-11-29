import { portUserRepository } from "../../../domain/repositories/port.User.Repository";
import { appError } from "../../../domain/exceptions/app.Error";
import { TokenPayload } from "../../../../../shared/services/auth.service";

export class useGetMe {
    constructor(private readonly _userRepo: portUserRepository) {}

    public async execute(idUser: number, claims: Pick<TokenPayload, "idActiveAssignment">) {
        const user = await this._userRepo.findById(idUser);

        if (!user) {
            throw new appError("40401", "Usuario no encontrado", "User not found", true);
        }

        const idActiveAssignment = claims.idActiveAssignment;
        if (idActiveAssignment == null || !user.verifyAssignment(idActiveAssignment)) {
            throw new appError("40302", "La asignación activa ya no es válida", "Active role assignment is no longer valid", true);
        }

        return {
            idUser: user.getId(),
            cEmail: user.getEmail(),
            cNombre: user.getNombre(),
            assignments: user.getAssignments(),
            activeAssignment: user.getAssignment(idActiveAssignment),
            permissions: user.getPermissionsForAssignment(idActiveAssignment),
        };
    }
}

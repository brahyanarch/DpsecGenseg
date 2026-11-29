import { portUserRepository } from "../../../domain/repositories/port.User.Repository";
import { generateToken } from "../../../../../shared/services/auth.service";
import { appError } from "../../../domain/exceptions/app.Error";

export class useSwitchAssignment {
    constructor(private readonly _userRepo: portUserRepository) {}

    public async execute(idUser: number, idActiveAssignment: number): Promise<{ token: string, user: any }> {
        // 1. Validar que el usuario exista y esté activo
        const user = await this._userRepo.findById(idUser);
        if (!user) {
            throw new appError("40401", "Usuario no encontrado", "User not found", true);
        }

        // 2. Validar que el usuario posea el perfil solicitado
        if (!user.verifyAssignment(idActiveAssignment)) throw new appError("40301", "El usuario no tiene acceso a esta asignación", "User does not own an active, current assignment", true);

        // 3. Generar nuevo token con el nuevo perfil activo
        const token = generateToken({
            nId: user.getId(),
            cEmail: user.getEmail(),
            idActiveAssignment
        });

        // 4. Preparar datos del usuario para la respuesta (similar al login)
        const userData = {
            email: user.getEmail(),
            nombre: user.getNombre(),
            assignments: user.getAssignments()
        };

        return { token, user: userData };
    }
}

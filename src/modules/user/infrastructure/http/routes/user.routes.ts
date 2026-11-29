// src/infrastructure/http/routes/user.routes.ts
import { Router } from "express";
import { AuthController } from "../controllers/auth.controller";
import { validateUserRegister } from "../middlewares/user-validator.middleware";
import { authenticate } from "../middlewares/auth.middleware";
import { resolveScope } from "../middlewares/scope.middleware";
import { checkPermission } from "../middlewares/permission.middleware";
import { requireGlobalAssignment } from "../middlewares/global-assignment.middleware";
import { requireOfficeAssignment } from "../middlewares/require-office-assignment.middleware";

const router = Router();
const authController = new AuthController();

// Aquí definimos las rutas que empiezan con /user o /auth
router.post("/login", authController.login);
router.post("/password/forgot", authController.forgotPassword);
router.post("/password/reset", authController.resetPassword);
router.post("/register", validateUserRegister, authController.register);
router.post("/invitaciones", authenticate, resolveScope, authController.createInvitation);
router.post("/invitaciones/validar", authController.validateInvitation);
router.post("/invitaciones/aceptar", authController.acceptInvitation);
router.get("/me", authenticate, authController.me);
router.post("/switch-assignment", authenticate, authController.switchAssignment);
router.get("/users", authenticate, resolveScope, requireOfficeAssignment, authController.getUsers);
router.get("/admin/users", authenticate, resolveScope, checkPermission("ADM_SYS_PRINCIPAL"), requireGlobalAssignment, authController.getUsers);
router.post("/assign-role", authController.assignRole);
router.patch("/users/:idUser/status", authenticate, resolveScope, checkPermission('DESACTIVAR_USUARIO'), authController.updateUserStatus);
router.delete("/users/:idUser", authenticate, resolveScope, checkPermission('ELIMINAR_USUARIO'), authController.softDeleteUser);
router.patch("/profiles/:idUsuarioUni/status", authenticate, resolveScope, checkPermission('DESACTIVAR_PERFIL'), authController.updateProfileStatus);
router.delete("/assignments/:idAssignment", authenticate, resolveScope, checkPermission('ELIMINAR_USUARIO'), authController.softDeleteProfile);

export default router;

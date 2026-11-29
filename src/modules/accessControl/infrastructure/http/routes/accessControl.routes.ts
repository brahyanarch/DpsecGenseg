import { Router } from "express";
import { AccessControlController } from "../controllers/accessControl.controller";
import { authenticate } from "../../../../user/infrastructure/http/middlewares/auth.middleware";
import { resolveScope } from "../../../../user/infrastructure/http/middlewares/scope.middleware";
import { checkPermission } from "../../../../user/infrastructure/http/middlewares/permission.middleware";

const router = Router();
const controller = new AccessControlController();

router.get("/roles", authenticate, resolveScope, checkPermission('VER_ROLES'), controller.getRoles);
router.get("/roles/:idRol", authenticate, resolveScope, checkPermission('VER_ROLES'), controller.getRoleById);
router.patch("/roles/:idRol/permissions/:idPermiso", authenticate, resolveScope, checkPermission('VER_ROLES'), controller.updateRolePermission);
router.get("/permissions", authenticate, resolveScope, checkPermission('VER_ROLES'), controller.getPermissions);
router.patch("/permissions/:idPermiso", authenticate, resolveScope, checkPermission('VER_ROLES'), controller.updatePermission);
router.post("/roles", authenticate, controller.createRole);
router.post("/permissions", authenticate, controller.createPermission);

export default router;

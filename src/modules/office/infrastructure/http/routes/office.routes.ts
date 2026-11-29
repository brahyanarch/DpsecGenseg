import { Router } from "express";
import { authenticate } from "../../../../user/infrastructure/http/middlewares/auth.middleware";
import { resolveScope } from "../../../../user/infrastructure/http/middlewares/scope.middleware";
import { checkAnyPermission, checkPermission } from "../../../../user/infrastructure/http/middlewares/permission.middleware";
import { OfficeController } from "../controllers/office.controller";

const router = Router();
const controller = new OfficeController();

router.post("/", controller.create);
router.get("/", authenticate, resolveScope, checkAnyPermission("LISTAR_OFICINAS", "ADM_SYS_PRINCIPAL"), controller.list);
router.get("/:idOficina", authenticate, resolveScope, checkAnyPermission("VER_OFICINA_PROPIA", "ADM_SYS_PRINCIPAL"), controller.getById);
router.patch("/:idOficina", authenticate, resolveScope, checkPermission("EDITAR_OFICINA_PROPIA"), controller.update);

export default router;

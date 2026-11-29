// src/shared/middlewares/require-assignment.middleware.ts

import { Request, Response, NextFunction } from "express";
import { appError } from "../../modules/user/domain/exceptions/app.Error";

export const requireAssignment = (req: Request, res: Response, next: NextFunction) => {
    if (req.user?.idActiveAssignment == null) {
        return next(new appError("403", "ACTIVE_ASSIGNMENT_REQUIRED", "Select an active assignment to continue", true));
    }
    next();
};

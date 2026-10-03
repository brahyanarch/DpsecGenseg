// src/shared/types/express.d.ts
import { TokenPayload } from '../services/auth.service';
import { SecurityContext } from './security';

declare global {
    namespace Express {
        interface Request {
            user?: TokenPayload;
            securityContext?: SecurityContext;
        }
    }
}

export {};

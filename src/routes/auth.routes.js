import {Router} from 'express'
import { getMe, login, logout, logoutAll, refreshToken, registerUser, verifyEmail } from '../controllers/auth.controllers.js';

const authRouter = Router();

/**
 * POST /api/auth/register
 */
authRouter.post("/register",registerUser)

/**
 * POST  /api/auth/login
 */
authRouter.post("/login",login)

/**
 * GET-me /api/auth/get-me
 */
authRouter.get("/get-me",getMe)

/**
 * GET /api/auth/refresh-token
 */
authRouter.get("/refresh-token",refreshToken)

/**
 * GET /api/auth/logout
 */
authRouter.get("/logout",logout)

/**
 * GET /api/auth/logout-all
 */
authRouter.get("/logout-all",logoutAll)

/**
 * GET /api/auth/verify-email
 */
authRouter.post("/verify-email",verifyEmail)

export default authRouter;

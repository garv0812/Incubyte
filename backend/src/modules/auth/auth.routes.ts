import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware";
import { loginController, registerController } from "./auth.controller";
import { loginSchema, registerSchema } from "./auth.schema";

export const authRouter = Router();

authRouter.post(
  "/register",
  validate({ body: registerSchema }),
  registerController
);

authRouter.post("/login", validate({ body: loginSchema }), loginController);

export default authRouter;

import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware";
import { registerController } from "./auth.controller";
import { registerSchema } from "./auth.schema";

export const authRouter = Router();

authRouter.post(
  "/register",
  validate({ body: registerSchema }),
  registerController
);

export default authRouter;

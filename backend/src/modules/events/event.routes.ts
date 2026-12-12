import { Router } from "express";
import { Role } from "@prisma/client";
import { authenticate } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/role.middleware";
import { validate } from "../../middlewares/validate.middleware";
import {
  createEventController,
  listEventsController,
} from "./event.controller";
import { createEventSchema } from "./event.schema";

export const eventRouter = Router();

eventRouter.use(authenticate);

eventRouter.get("/", listEventsController);
eventRouter.post(
  "/",
  requireRole(Role.ADMIN),
  validate({ body: createEventSchema }),
  createEventController
);

export default eventRouter;

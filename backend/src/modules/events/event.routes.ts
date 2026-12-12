import { Router } from "express";
import { Role } from "@prisma/client";
import { authenticate } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/role.middleware";
import { validate } from "../../middlewares/validate.middleware";
import {
  addSeatsController,
  bookTicketsController,
} from "../bookings/booking.controller";
import {
  addSeatsSchema,
  bookTicketsSchema,
} from "../bookings/booking.schema";
import {
  createEventController,
  deleteEventController,
  listEventsController,
  searchEventsController,
  updateEventController,
} from "./event.controller";
import {
  createEventSchema,
  eventIdParamSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from "./event.schema";

export const eventRouter = Router();

eventRouter.use(authenticate);

eventRouter.get("/", listEventsController);
eventRouter.get(
  "/search",
  validate({ query: searchEventsQuerySchema }),
  searchEventsController
);
eventRouter.post(
  "/",
  requireRole(Role.ADMIN),
  validate({ body: createEventSchema }),
  createEventController
);
eventRouter.put(
  "/:id",
  requireRole(Role.ADMIN),
  validate({ params: eventIdParamSchema, body: updateEventSchema }),
  updateEventController
);
eventRouter.delete(
  "/:id",
  requireRole(Role.ADMIN),
  validate({ params: eventIdParamSchema }),
  deleteEventController
);
eventRouter.post(
  "/:id/book",
  validate({ params: eventIdParamSchema, body: bookTicketsSchema }),
  bookTicketsController
);
eventRouter.post(
  "/:id/add-seats",
  requireRole(Role.ADMIN),
  validate({ params: eventIdParamSchema, body: addSeatsSchema }),
  addSeatsController
);

export default eventRouter;

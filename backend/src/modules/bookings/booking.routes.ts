import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware";
import { validate } from "../../middlewares/validate.middleware";
import {
  cancelBookingController,
  getMyBookingsController,
} from "./booking.controller";
import { bookingIdParamSchema } from "./booking.schema";

export const bookingRouter = Router();

bookingRouter.use(authenticate);

bookingRouter.get("/me", getMyBookingsController);
bookingRouter.post(
  "/:id/cancel",
  validate({ params: bookingIdParamSchema }),
  cancelBookingController
);

export default bookingRouter;

import express, { Router } from "express";
import cors from "cors";
import { AppError } from "./utils/AppError";
import { errorMiddleware } from "./middlewares/error.middleware";
import authRouter from "./modules/auth/auth.routes";

export const app = express();

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api/auth", authRouter);

// Placeholder mounts until events and bookings modules are implemented via TDD
const placeholderRouter = Router();
app.use("/api/events", placeholderRouter);
app.use("/api/bookings", placeholderRouter);

app.use((req, _res, next) => {
  next(new AppError(`Route ${req.method} ${req.originalUrl} not found`, 404));
});

app.use(errorMiddleware);

export default app;

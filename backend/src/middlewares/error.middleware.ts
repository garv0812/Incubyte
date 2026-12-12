import { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";
import { formatZodIssues } from "./validate.middleware";

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      status: "error",
      message: err.message,
      ...(err.details !== undefined ? { errors: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      status: "error",
      message: "Validation failed",
      errors: formatZodIssues(err),
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const target = Array.isArray(err.meta?.target)
        ? err.meta.target.join(", ")
        : typeof err.meta?.target === "string"
          ? err.meta.target
          : undefined;
      const message = target
        ? `Duplicate value for unique field(s): ${target}`
        : "Unique constraint violation";

      res.status(409).json({
        status: "error",
        message,
      });
      return;
    }

    if (err.code === "P2025") {
      res.status(404).json({
        status: "error",
        message: "Resource not found",
      });
      return;
    }

    if (err.code === "P2003") {
      res.status(400).json({
        status: "error",
        message: "Invalid reference to related resource",
      });
      return;
    }
  }

  if (
    err instanceof SyntaxError &&
    "status" in err &&
    (err as { status?: number }).status === 400 &&
    "body" in err
  ) {
    res.status(400).json({
      status: "error",
      message: "Invalid JSON payload",
    });
    return;
  }

  if (
    err instanceof Error &&
    (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError")
  ) {
    res.status(401).json({
      status: "error",
      message: "Invalid or expired authentication token",
    });
    return;
  }

  if (env.NODE_ENV !== "test") {
    console.error("Unhandled error:", err);
  }

  res.status(500).json({
    status: "error",
    message: "Internal server error",
  });
}

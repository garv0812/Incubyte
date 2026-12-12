import { NextFunction, Request, Response } from "express";
import { z, ZodError } from "zod";
import { AppError } from "../utils/AppError";

export interface ValidationIssue {
  field: string;
  message: string;
}

export interface RequestValidationSchemas {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}

export function formatZodIssues(error: ZodError): ValidationIssue[] {
  return error.issues.map((issue) => ({
    field: issue.path.join(".") || "request",
    message: issue.message,
  }));
}

function isZodType(schema: unknown): schema is z.ZodType {
  return schema instanceof z.ZodType;
}

export function validate(schema: z.ZodType | RequestValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (isZodType(schema)) {
        const parsed = schema.parse({
          body: req.body ?? {},
          query: req.query,
          params: req.params,
        }) as {
          body?: unknown;
          query?: unknown;
          params?: unknown;
        };

        if (parsed.body !== undefined) {
          req.body = parsed.body;
        }
        if (parsed.params !== undefined) {
          req.params = parsed.params as Request["params"];
        }
        if (parsed.query !== undefined) {
          Object.defineProperty(req, "query", {
            value: parsed.query,
            writable: true,
            enumerable: true,
            configurable: true,
          });
        }
        next();
        return;
      }

      if (schema.params) {
        req.params = schema.params.parse(req.params) as Request["params"];
      }
      if (schema.query) {
        const parsedQuery = schema.query.parse(req.query);
        Object.defineProperty(req, "query", {
          value: parsedQuery,
          writable: true,
          enumerable: true,
          configurable: true,
        });
      }
      if (schema.body) {
        req.body = schema.body.parse(req.body ?? {});
      }

      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(new AppError("Validation failed", 400, true, formatZodIssues(error)));
        return;
      }
      next(error);
    }
  };
}

import { Request, Response } from "express";
import { registerUser } from "./auth.service";

export async function registerController(
  req: Request,
  res: Response
): Promise<void> {
  const result = await registerUser(req.body);
  res.status(201).json(result);
}

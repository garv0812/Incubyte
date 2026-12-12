import { Request, Response } from "express";
import { loginUser, registerUser } from "./auth.service";

export async function registerController(
  req: Request,
  res: Response
): Promise<void> {
  const result = await registerUser(req.body);
  res.status(201).json(result);
}

export async function loginController(
  req: Request,
  res: Response
): Promise<void> {
  const result = await loginUser(req.body);
  res.status(200).json(result);
}

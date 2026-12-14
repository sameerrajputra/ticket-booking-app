import { NextFunction, Request, RequestHandler, Response } from "express";
import z, { string } from "zod";
import { BadRequestException } from "../utils/appError.js";


export const userId = z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/);

export const requireMockUser: RequestHandler = (req: Request, res: Response, next: NextFunction) => {
    const parsed = userId.safeParse(req.header('x-user-id'))
    if(!parsed.success) {
        throw new BadRequestException(
            'X-User-Id header is required'
        )
    }
    res.locals.userId = parsed.data
    next()
}

export const getUserId = (locals: Record<string, unknown>): string => {
    const userId = locals.userId
    if (typeof userId !== 'string') {
        throw new BadRequestException('requireMockUser middleware no applied')
    }
    return userId
}
import { Request, Response } from "express";
import { asyncHandler } from "../../middlewares/asyncHandler.middleware.js";
import { getEventByIdService, getEventTicketsService, listEventsService } from "./events.service.js";
import { HTTPSTATUS } from "../../config/http.config.js";
import { eventIdSchema } from "./event.validation.js";


export const getEventsController = asyncHandler (
    async (req: Request, res: Response) => {
        const { events } = await listEventsService()
        return res.status(HTTPSTATUS.OK).json({
            message: "Events fetched successfully",
            data: events
        })
    }
)

export const getEventByIdController = asyncHandler (
    async (req: Request, res: Response) => {
        const eventId = eventIdSchema.parse(req.params.eventId)
        const event = await getEventByIdService(eventId)
        return res.status(HTTPSTATUS.OK).json({
            message: "Event fetched successfully",
            data: event
        })
    }
)

export const getEventTicketsController = asyncHandler (
    async (req: Request, res: Response) => {
        const eventId = eventIdSchema.parse(req.params.eventId)
        const { tickets } = await getEventTicketsService(eventId)
        return res.status(HTTPSTATUS.OK).json({
            message: "Tickets fetched successfully",
            data: tickets
        })
    }
)
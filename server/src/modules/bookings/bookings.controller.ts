import { Request, Response } from "express";
import { asyncHandler } from "../../middlewares/asyncHandler.middleware.js";
import { getUserId, userId } from "../../middlewares/mockUser.middleware.js";
import { refactoredItems, CreateBookingBody, parseIdempotencyKey, hashBookingRequest, bookingIdSchema } from "./bookings.validation.js";
import { eventIdSchema } from "../events/event.validation.js";
import { createBookingService, getBookingForUserService, listUserBookingsService } from "./bookings.service.js";
import { HTTPSTATUS } from "../../config/http.config.js";


export const createBookingController = asyncHandler(
    async (req: Request, res: Response) => {
        const userId = getUserId(res.locals)
        const idempotencyKey = parseIdempotencyKey(req.header('idempotency-key'))
        const eventId = eventIdSchema.parse(req.params.eventId)
        const body = CreateBookingBody.parse(req.body)

        const items = refactoredItems(body.items)
        const requestHash = hashBookingRequest(items, body.simulatePayment)

        const { booking, replayed } = await createBookingService({
            eventId,
            userId,
            idempotencyKey,
            requestHash,
            items,
            simulatePayment: body.simulatePayment
        })

        if (replayed) res.set('Idempotent-Replayed', 'true')
        return res.status(replayed ? HTTPSTATUS.OK : HTTPSTATUS.CREATED).json({
            message: replayed? 'Booking has already been created' : 'Booking created successfully',
            data: booking
        })
    }
)

export const getBookingForUserController = asyncHandler(
    async (req: Request, res: Response) => {
        const userId = getUserId(res.locals)
        const bookingId = bookingIdSchema.parse(req.params.bookingId)

        const bookingData = await getBookingForUserService(bookingId, userId)
        return res.status(HTTPSTATUS.OK).json({
            message: 'Booking fetched successfully.',
            data: bookingData
        })
    }
)

export const listUserBookingsController = asyncHandler(
    async (req: Request, res: Response) => {
        const userId = getUserId(res.locals)
        const eventId = eventIdSchema.parse(req.params.eventId)

        const bookings = await listUserBookingsService(eventId, userId)
        return res.status(HTTPSTATUS.OK).json({
            message: 'Booking fetched successfully.',
            data: bookings
        })
    }
)
import { Router } from "express";
import { requireMockUser } from "../../middlewares/mockUser.middleware.js";
import { createBookingController, getBookingForUserController, listUserBookingsController } from "./bookings.controller.js";

const bookingRoutes = Router()

bookingRoutes.post('/events/:eventId/bookings', requireMockUser, createBookingController)

bookingRoutes.get('/events/:eventId/bookings', requireMockUser, listUserBookingsController)

bookingRoutes.get('/bookings/:bookingId', requireMockUser, getBookingForUserController)

export default bookingRoutes
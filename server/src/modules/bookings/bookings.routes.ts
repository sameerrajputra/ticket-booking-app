import { Router } from "express";
import { requireMockUser } from "../../middlewares/mockUser.middleware.js";
import { createBookingController, getBookingForUserController } from "./bookings.controller.js";

const bookingRoutes = Router()

bookingRoutes.post('/events/:eventId/bookings', requireMockUser, createBookingController)

bookingRoutes.get('/bookings/:bookingId', requireMockUser, getBookingForUserController)

export default bookingRoutes
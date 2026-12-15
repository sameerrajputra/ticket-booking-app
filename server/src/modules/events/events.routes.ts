import { Router } from "express";
import { getEventByIdController, getEventsController, getEventTicketsController } from "./events.controller.js";

const eventRoutes = Router()

eventRoutes.get('/', getEventsController)
eventRoutes.get('/:eventId', getEventByIdController)
eventRoutes.get('/:eventId/tickets', getEventTicketsController)

export default eventRoutes
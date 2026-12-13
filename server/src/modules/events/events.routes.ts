import { Router } from "express";
import { getEventByIdController, getEventsController } from "./events.controller.js";
import { getEventTicketsService } from "./events.service.js";

const eventRoutes = Router()

eventRoutes.get('/', getEventsController)
eventRoutes.get('/:id', getEventByIdController)
eventRoutes.get('/:eventId/tickets', getEventTicketsService)

export default eventRoutes
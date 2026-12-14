import express, { Request, Response } from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { env } from './config/env.config.js'
import { pool } from './database/pool.js'
import { HTTPSTATUS } from './config/http.config.js'
import { asyncHandler } from './middlewares/asyncHandler.middleware.js'
import { ServiceUnavailableException } from './utils/appError.js'
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.middleware.js'
import eventRoutes from './modules/events/events.routes.js'
import bookingRoutes from './modules/bookings/bookings.routes.js'


export function createApp () {
    const app = express()

    app.use(helmet())
    app.use(cors({ origin: env.CORS_ORIGIN }))
    app.use(express.json({ limit: '16kb' }))
    app.use(express.urlencoded({ extended: true }));

    app.get('/health/live', (req: Request, res: Response) => {
        res.status(HTTPSTATUS.OK).json({ status:'ok' })
    })
    
    app.get('/health/ready', asyncHandler(async (req: Request, res: Response) => {
        try {
            await pool.query('SELECT 1')
            return res.status(HTTPSTATUS.OK).json({ status: 'ok' })
        } catch (err) {
            throw new ServiceUnavailableException('Service unavailable')
        }
    })
    )

    app.use('/api/events', eventRoutes)
    app.use('/api', bookingRoutes)
    app.use(notFoundHandler);
    app.use(errorHandler);
    return app;
}
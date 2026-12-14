import z from "zod";
import { BadRequestException } from "../../utils/appError.js";
import { env } from "../../config/env.config.js";
import { createHash } from "node:crypto";

export const bookingIdSchema = z.uuid()

const idempotencyKeySchema = z
    .string()
    .min(8)
    .max(100)
    .regex(/^[\x21-\x7E]+$/);

export const parseIdempotencyKey = (value: string | undefined): string => {
    const parsed = idempotencyKeySchema.safeParse(value)
    if (!parsed.success) {
        throw new BadRequestException(
            'Idempotency-Key header is required'
        )
    }
    return parsed.data
}

export const CreateBookingBody = z
    .object({
        items: z
            .array(
                z.object({
                    tierId: z.uuid().transform((id) => id.toLowerCase()),
                    quantity: z.number().int().positive()
                })
            )
            .min(1, 'At least one item is required.')
            .max(20),
        simulatePayment: z.enum(['success', 'fail']).optional(),
    })
    .superRefine((body, ctx) => {
        const total = body.items.reduce((sum, item) => sum + item.quantity, 0)
        if (total > env.MAX_TICKETS_PER_BOOKING) {
            ctx.addIssue({
                code: 'custom',
                path: ['items'],
                message: `A booking may contain at most ${env.MAX_TICKETS_PER_BOOKING} tickets in total.`
            })
        }
    })

export type CreateBookingBody = z.infer<typeof CreateBookingBody>

export interface RefactoredItem {
    tierId: string;
    quantity: number;
}

// const items = [
//     { tierId: "tier-b", quantity: 2 },
//     { tierId: "tier-a", quantity: 3 },
//     { tierId: "tier-b", quantity: 4 },
//     { tierId: "tier-c", quantity: 1 },
//   ];

export const refactoredItems = (items: RefactoredItem[]): RefactoredItem[] => {
    const merged = new Map<string, number>()
    for (const item of items) {
        merged.set(item.tierId, (merged.get(item.tierId) ?? 0) + item.quantity)
    }
    return [...merged.entries()]
        .map(([tierId, quantity]) => ({ tierId, quantity }))
        .sort((a, b) => (a.tierId < b.tierId ? -1 : a.tierId > b.tierId ? 1 : 0))
}

export const hashBookingRequest = (
    items: RefactoredItem[],
    simulatePayment: CreateBookingBody['simulatePayment']
): string => {
    const canonical = JSON.stringify ({ items, simulatePayment: simulatePayment ?? null })
    return createHash('sha256').update(canonical).digest('hex')
}
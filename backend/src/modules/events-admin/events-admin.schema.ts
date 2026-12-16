import { DeliveryStatus } from '@prisma/client';
import { z } from 'zod';

export const listEventsSchema = z.object({
  type: z.string().max(60).optional(),
  userId: z.string().max(60).optional(),
  correlationId: z.string().max(64).optional(),
  status: z.nativeEnum(DeliveryStatus).optional(),
  take: z.coerce.number().int().min(1).max(200).default(50),
});

export const listAuditSchema = z.object({
  userId: z.string().max(60).optional(),
  action: z.string().max(60).optional(),
});

export type ListEventsInput = z.infer<typeof listEventsSchema>;

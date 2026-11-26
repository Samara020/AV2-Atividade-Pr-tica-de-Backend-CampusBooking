import { z } from 'zod';

const MAX_INT32 = 2147483647;
const ISO_OFFSET_REGEX = /(Z|[+-]\d{2}:\d{2})$/;

const isoMinuteDateSchema = z
  .string()
  .refine((val) => ISO_OFFSET_REGEX.test(val), {
    message: 'Data deve conter offset explícito (Z ou ±HH:MM).'
  })
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Data ISO 8601 inválida.'
  })
  .refine((val) => {
    const d = new Date(val);
    return d.getUTCSeconds() === 0 && d.getUTCMilliseconds() === 0;
  }, {
    message: 'Horário deve ter precisão de minutos (segundos e milissegundos zerados).'
  });

const positiveIntId = z
  .number()
  .int()
  .positive()
  .max(MAX_INT32);

export const createBookingSchema = z
  .object({
    userId: positiveIntId,
    roomId: positiveIntId,
    startAt: isoMinuteDateSchema,
    endAt: isoMinuteDateSchema,
    purpose: z.string().trim().min(1).max(200)
  })
  .strict();

export const updateBookingSchema = z
  .object({
    roomId: positiveIntId.optional(),
    startAt: isoMinuteDateSchema.optional(),
    endAt: isoMinuteDateSchema.optional(),
    purpose: z.string().trim().min(1).max(200).optional()
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Informe ao menos um campo para atualização.'
  });

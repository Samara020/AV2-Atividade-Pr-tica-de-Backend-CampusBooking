import { z } from 'zod';

const MAX_INT32 = 2147483647;
const ISO_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;


function diaExiste(texto: string): boolean {
  const [ano, mes, dia] = texto.slice(0, 10).split('-').map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}

const isoMinuteDateSchema = z
  .string()
  .refine((val) => ISO_REGEX.test(val), {
    message: 'Data deve estar no formato 2027-02-10T11:00:00-03:00.'
  })
  .refine(diaExiste, {
    message: 'Esse dia não existe no calendário.'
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

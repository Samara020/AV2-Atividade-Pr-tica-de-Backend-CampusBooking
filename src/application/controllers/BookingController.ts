import type { Request, Response } from 'express';
import { z } from 'zod';
import { BookingService } from '../../infrastructure/services/booking.service.js';
import {
  createBookingSchema,
  updateBookingSchema
} from '../validators/booking.schemas.js';

const MAX_INT32 = 2147483647;

const bookingIdParamsSchema = z
  .object({
    id: z.coerce.number().int().positive().max(MAX_INT32)
  })
  .strict();

export class BookingController {
  private service = new BookingService();

  create = async (req: Request, res: Response): Promise<void> => {
    const payload = createBookingSchema.parse(req.body);
    const booking = await this.service.create(payload);
    res.status(201).json(booking);
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const { id } = bookingIdParamsSchema.parse(req.params);
    const payload = updateBookingSchema.parse(req.body);
    const booking = await this.service.update(id, payload);
    res.status(200).json(booking);
  };

  delete = async (req: Request, res: Response): Promise<void> => {
    const { id } = bookingIdParamsSchema.parse(req.params);
    await this.service.delete(id);
    res.status(204).send();
  };
}
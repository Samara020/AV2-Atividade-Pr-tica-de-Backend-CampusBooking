import type { Request, Response } from 'express';
import { z } from 'zod';
import { RoomType } from '@prisma/client';
import { RoomService } from '../../infrastructure/services/room.service.js';

const MAX_INT32 = 2147483647;

const roomListQuerySchema = z
  .object({
    buildingId: z.coerce.number().int().positive().max(MAX_INT32).optional(),
    type: z.nativeEnum(RoomType).optional(),
    minCapacity: z.coerce.number().int().positive().max(MAX_INT32).optional(),
    active: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .optional(),
    name: z.string().trim().min(1).optional()
  })
  .strict();

export class RoomController {
  private service = new RoomService();

  list = async (req: Request, res: Response): Promise<void> => {
    const filters = roomListQuerySchema.parse(req.query);
    const rooms = await this.service.list(filters);
    res.status(200).json(rooms);
  };
}

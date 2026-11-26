import type { Request, Response } from 'express';
import { z } from 'zod';
import { BuildingService } from '../../infrastructure/services/building.service.js';

const MAX_INT32 = 2147483647;

const usageParamsSchema = z
  .object({
    buildingId: z.coerce.number().int().positive().max(MAX_INT32)
  })
  .strict();

const usageQuerySchema = z
  .object({
    date: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD.')
  })
  .strict();

export class BuildingController {
  private service = new BuildingService();

  usage = async (req: Request, res: Response): Promise<void> => {
    const { buildingId } = usageParamsSchema.parse(req.params);
    const { date } = usageQuerySchema.parse(req.query);
    const report = await this.service.usage(buildingId, date);
    res.status(200).json(report);
  };
}
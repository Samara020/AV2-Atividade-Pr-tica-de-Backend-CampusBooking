import type { Room, Prisma } from '@prisma/client';
import type { RoomFilters } from '../../shared/types.js';
import { prisma } from '../prisma/index.js';

export class RoomRepository {
  async list(filters: RoomFilters): Promise<Room[]> {
    const where: Prisma.RoomWhereInput = {};

    if (filters.buildingId !== undefined) {
      where.buildingId = filters.buildingId;
    }

    if (filters.type !== undefined) {
      where.type = filters.type;
    }

    if (filters.minCapacity !== undefined) {
      where.capacity = { gte: filters.minCapacity };
    }

    if (filters.active !== undefined) {
      where.active = filters.active;
    }

    if (filters.name !== undefined && filters.name.trim().length > 0) {
      where.name = {
        contains: filters.name.trim(),
        mode: 'insensitive'
      };
    }

    return prisma.room.findMany({
      where,
      orderBy: [{ buildingId: 'asc' }, { id: 'asc' }]
    });
  }

  async findById(id: number): Promise<Room | null> {
    return prisma.room.findUnique({
      where: { id }
    });
  }
}
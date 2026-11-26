import type { Usage } from '../../shared/types.js';
import { BuildingRepository } from '../repositories/building.repository.js';
import { AppError } from '../../shared/errors/AppError.js';

const DAILY_AVAILABLE_MINUTES = 14 * 60; 

export class BuildingService {
  private repo = new BuildingRepository();

  async usage(buildingId: number, date: string): Promise<Usage> {
    const windowStart = new Date(`${date}T08:00:00-03:00`);
    const windowEnd = new Date(`${date}T22:00:00-03:00`);

    if (Number.isNaN(windowStart.getTime()) || Number.isNaN(windowEnd.getTime())) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Data inválida. Use o formato YYYY-MM-DD.');
    }

    const building = await this.repo.findById(buildingId);
    if (!building) {
      throw new AppError(404, 'BUILDING_NOT_FOUND', 'Prédio não encontrado.');
    }

    const roomsWithBookings = await this.repo.roomsWithBookings(
      buildingId,
      windowStart,
      windowEnd
    );

    let totalBookings = 0;
    let totalBookedMinutes = 0;
    let totalAvailableMinutes = 0;

    const rooms = roomsWithBookings.map((room) => {
      const availableMinutes = room.active ? DAILY_AVAILABLE_MINUTES : 0;
      const bookedMinutes = room.bookings.reduce((acc, booking) => {
        const effectiveStart = booking.startAt < windowStart ? windowStart : booking.startAt;
        const effectiveEnd = booking.endAt > windowEnd ? windowEnd : booking.endAt;
        const minutes = Math.max(
          0,
          Math.round((effectiveEnd.getTime() - effectiveStart.getTime()) / (1000 * 60))
        );
        return acc + minutes;
      }, 0);

      totalBookings += room.bookings.length;
      totalBookedMinutes += bookedMinutes;
      totalAvailableMinutes += availableMinutes;

      const usagePercentage =
        availableMinutes > 0
          ? Number(((bookedMinutes / availableMinutes) * 100).toFixed(2))
          : 0;

      return {
        roomId: room.id,
        name: room.name,
        bookings: room.bookings.length,
        bookedMinutes,
        availableMinutes,
        usagePercentage
      };
    });

    const overallUsagePercentage =
      totalAvailableMinutes > 0
        ? Number(((totalBookedMinutes / totalAvailableMinutes) * 100).toFixed(2))
        : 0;

    return {
      buildingId: building.id,
      buildingName: building.name,
      date,
      totalRooms: roomsWithBookings.length,
      totalBookings,
      totalAvailableMinutes,
      totalBookedMinutes,
      overallUsagePercentage,
      rooms
    };
  }
}
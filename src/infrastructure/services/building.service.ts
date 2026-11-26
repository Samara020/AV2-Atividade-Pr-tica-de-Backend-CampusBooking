import type { Usage } from '../../shared/types.js';
import { BuildingRepository } from '../repositories/building.repository.js';
import { AppError } from '../../shared/errors/AppError.js';

const DAILY_AVAILABLE_MINUTES = 14 * 60; // 08:00 às 22:00 = 840 minutos

function parseStrictCalendarDate(dateStr: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Data inválida. Use o formato YYYY-MM-DD.');
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
// DEPOIS
const check = new Date(0);
check.setUTCFullYear(year, month - 1, day);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Data de calendário inexistente.');
  }

  return { year, month, day };
}

export class BuildingService {
  private repo = new BuildingRepository();

  async usage(buildingId: number, date: string): Promise<Usage> {
    const { year, month, day } = parseStrictCalendarDate(date);
    const yyyy = String(year).padStart(4, '0');
    const mm = String(month).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    const normalizedDate = `${yyyy}-${mm}-${dd}`;

    const windowStart = new Date(`${normalizedDate}T08:00:00-03:00`);
    const windowEnd = new Date(`${normalizedDate}T22:00:00-03:00`);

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
    const totalAvailableMinutes = roomsWithBookings.length * DAILY_AVAILABLE_MINUTES;

    const rooms = roomsWithBookings
      .map((room) => {
        const bookedMinutes = room.bookings.reduce((acc, booking) => {
          const effectiveStart = booking.startAt < windowStart ? windowStart : booking.startAt;
          const effectiveEnd = booking.endAt > windowEnd ? windowEnd : booking.endAt;
          const minutes = Math.max(
            0,
            Math.round((effectiveEnd.getTime() - effectiveStart.getTime()) / (1000 * 60))
          );
          return acc + minutes;
        }, 0);

        const availableMinutes = Math.max(0, DAILY_AVAILABLE_MINUTES - bookedMinutes);

        totalBookings += room.bookings.length;
        totalBookedMinutes += bookedMinutes;

        const usagePercentage = Number(
          ((bookedMinutes / DAILY_AVAILABLE_MINUTES) * 100).toFixed(2)
        );

        return {
          roomId: room.id,
          name: room.name,
          bookings: room.bookings.length,
          bookedMinutes,
          availableMinutes,
          usagePercentage
        };
      })
      .sort((a, b) => {
        if (b.usagePercentage !== a.usagePercentage) {
          return b.usagePercentage - a.usagePercentage;
        }
        return a.roomId - b.roomId;
      });

    const overallUsagePercentage =
      totalAvailableMinutes > 0
        ? Number(((totalBookedMinutes / totalAvailableMinutes) * 100).toFixed(2))
        : 0;

    return {
      buildingId: building.id,
      buildingName: building.name,
      date: normalizedDate,
      totalRooms: roomsWithBookings.length,
      totalBookings,
      totalAvailableMinutes,
      totalBookedMinutes,
      overallUsagePercentage,
      rooms
    };
  }
}

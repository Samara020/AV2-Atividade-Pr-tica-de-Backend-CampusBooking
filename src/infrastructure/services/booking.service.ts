import { Prisma, type Booking } from '@prisma/client';
import type { CreateBooking, UpdateBooking } from '../../shared/types.js';
import { BookingRepository } from '../repositories/booking.repository.js';
import { RoomRepository } from '../repositories/room.repository.js';
import { AppError } from '../../shared/errors/AppError.js';

const RECIFE_OFFSET_HOURS = -3;
const MAX_DURATION_MINUTES = 120;
const OPEN_MINUTES = 8 * 60; // 08:00
const CLOSE_MINUTES = 22 * 60; // 22:00

function toRecifeDateParts(date: Date) {
  const shifted = new Date(date.getTime() + RECIFE_OFFSET_HOURS * 60 * 60 * 1000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    minutesFromMidnight: shifted.getUTCHours() * 60 + shifted.getUTCMinutes()
  };
}

function validateBookingWindow(startAt: Date, endAt: Date) {
  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Datas de início ou término inválidas.');
  }

  if (endAt <= startAt) {
    throw new AppError(400, 'INVALID_INTERVAL', 'O término da reserva deve ser posterior ao início.');
  }

  const durationMinutes = (endAt.getTime() - startAt.getTime()) / (1000 * 60);
  if (durationMinutes > MAX_DURATION_MINUTES) {
    throw new AppError(
      400,
      'MAX_DURATION_EXCEEDED',
      'A duração máxima de uma reserva é de 2 horas (120 minutos).'
    );
  }

  const startRecife = toRecifeDateParts(startAt);
  const endRecife = toRecifeDateParts(endAt);

  const sameRecifeDay =
    startRecife.year === endRecife.year &&
    startRecife.month === endRecife.month &&
    startRecife.day === endRecife.day;

  if (
    !sameRecifeDay ||
    startRecife.minutesFromMidnight < OPEN_MINUTES ||
    endRecife.minutesFromMidnight > CLOSE_MINUTES
  ) {
    throw new AppError(
      400,
      'OUTSIDE_OPERATING_HOURS',
      'As reservas devem ocorrer entre 08:00 e 22:00 no horário de Recife (UTC-03).'
    );
  }
}

export class BookingService {
  private repo = new BookingRepository();
  private roomRepo = new RoomRepository();

  async create(data: CreateBooking): Promise<Booking> {
    const startAt = new Date(data.startAt);
    const endAt = new Date(data.endAt);
    validateBookingWindow(startAt, endAt);

    if (startAt <= new Date()) {
      throw new AppError(
        400,
        'BOOKING_IN_PAST',
        'Não é permitido criar reserva com horário de início no passado.'
      );
    }

    const [user, room] = await Promise.all([
      this.repo.findUser(data.userId),
      this.roomRepo.findById(data.roomId)
    ]);

    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Usuário não encontrado.');
    }

    if (!room) {
      throw new AppError(404, 'ROOM_NOT_FOUND', 'Sala não encontrada.');
    }

    if (!room.active) {
      throw new AppError(409, 'ROOM_INACTIVE', 'Não é possível reservar uma sala inativa.');
    }

    const [roomConflict, userConflict] = await Promise.all([
      this.repo.findRoomConflict(data.roomId, startAt, endAt),
      this.repo.findUserConflict(data.userId, startAt, endAt)
    ]);

    if (roomConflict) {
      throw new AppError(
        409,
        'ROOM_BOOKING_CONFLICT',
        'A sala já possui reserva neste intervalo de horário.'
      );
    }

    if (userConflict) {
      throw new AppError(
        409,
        'USER_BOOKING_CONFLICT',
        'O usuário já possui outra reserva neste intervalo de horário.'
      );
    }

    try {
      return await this.repo.create({
        userId: data.userId,
        roomId: data.roomId,
        startAt,
        endAt,
        purpose: data.purpose
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AppError(
          409,
          'ROOM_BOOKING_CONFLICT',
          'Já existe uma reserva iniciando neste mesmo instante para esta sala.'
        );
      }
      throw error;
    }
  }

  async update(id: number, data: UpdateBooking): Promise<Booking> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new AppError(404, 'BOOKING_NOT_FOUND', 'Reserva não encontrada.');
    }

    if (existing.startAt <= new Date()) {
      throw new AppError(
        409,
        'BOOKING_ALREADY_STARTED',
        'Não é permitido alterar uma reserva que já começou.'
      );
    }

    const roomId = data.roomId ?? existing.roomId;
    const startAt = data.startAt ? new Date(data.startAt) : existing.startAt;
    if (startAt <= new Date()) {
      throw new AppError(
        400,
        'NÃO_PERMITIDO_ALTERAR_INICIO',
        'Não é permitido alterar reserva para horário de início no passado.'
      );
    }
    const endAt = data.endAt ? new Date(data.endAt) : existing.endAt;
    const purpose = data.purpose ?? existing.purpose;

    validateBookingWindow(startAt, endAt);

    const room = await this.roomRepo.findById(roomId);
    if (!room) {
      throw new AppError(404, 'ROOM_NOT_FOUND', 'Sala não encontrada.');
    }

    if (!room.active) {
      throw new AppError(409, 'ROOM_INACTIVE', 'Não é possível reservar uma sala inativa.');
    }

    const [roomConflict, userConflict] = await Promise.all([
      this.repo.findRoomConflict(roomId, startAt, endAt, id),
      this.repo.findUserConflict(existing.userId, startAt, endAt, id)
    ]);

    if (roomConflict) {
      throw new AppError(
        409,
        'ROOM_BOOKING_CONFLICT',
        'A sala já possui reserva neste intervalo de horário.'
      );
    }

    if (userConflict) {
      throw new AppError(
        409,
        'USER_BOOKING_CONFLICT',
        'O usuário já possui outra reserva neste intervalo de horário.'
      );
    }

    try {
      return await this.repo.update(id, {
        roomId,
        startAt,
        endAt,
        purpose
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AppError(
          409,
          'ROOM_BOOKING_CONFLICT',
          'Já existe uma reserva iniciando neste mesmo instante para esta sala.'
        );
      }
      throw error;
    }
  }

  async delete(id: number): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new AppError(404, 'BOOKING_NOT_FOUND', 'Reserva não encontrada.');
    }

    if (existing.startAt <= new Date()) {
      throw new AppError(
        409,
        'BOOKING_ALREADY_STARTED',
        'Não é permitido cancelar uma reserva que já começou.'
      );
    }

    await this.repo.delete(id);
  }
}

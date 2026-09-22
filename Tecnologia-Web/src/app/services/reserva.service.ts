import { Injectable } from '@angular/core';
import { Reserva } from '../models/reserva';
import { CrearReservaDto } from '../models/crear-reserva-dto';
import { EstadoReserva } from '../models/estado-reserva';

@Injectable({
  providedIn: 'root'
})
export class ReservaService {

  private readonly LLAVE = 'reservas';
  private readonly HORAS_DESCANSO = 4;

  constructor() { }

  getReservas(): Reserva[] {
    const texto = localStorage.getItem(this.LLAVE);
    if (texto === null) {
      return [];
    }
    return JSON.parse(texto);
  }

  // NUEVO: el tipo de retorno ahora incluye 'DUPLICADO'
  crearReserva(dto: CrearReservaDto): Reserva | 'CHOQUE' | 'DESCANSO' | 'DUPLICADO' {

    if (this.esDuplicado(dto)) {   // NUEVO: se revisa primero
      return 'DUPLICADO';
    }

    if (this.hayChoque(dto)) {
      return 'CHOQUE';
    }

    if (this.faltaDescanso(dto)) {
      return 'DESCANSO';
    }

    const reservas = this.getReservas();

    const nueva: Reserva = {
      ...dto,
      id: Date.now().toString(),
      estado: EstadoReserva.Pendiente,
      fechaCreacion: new Date().toISOString()
    };

    reservas.push(nueva);
    this.guardarReservas(reservas);
    return nueva;
  }

  // NUEVO: método completo, mismo usuario intentando la MISMA reserva exacta
  private esDuplicado(candidata: CrearReservaDto): boolean {
    return this.getReservas().some(existente =>
      existente.espacioId === candidata.espacioId &&
      existente.usuarioId === candidata.usuarioId &&
      existente.fecha === candidata.fecha &&
      existente.horaInicio === candidata.horaInicio &&
      existente.horaFin === candidata.horaFin &&
      existente.estado !== EstadoReserva.Cancelada
    );
  }

  private hayChoque(candidata: CrearReservaDto): boolean {
    return this.getReservas().some(existente =>
      existente.espacioId === candidata.espacioId &&
      existente.fecha === candidata.fecha &&
      existente.estado !== EstadoReserva.Cancelada &&
      candidata.horaInicio < existente.horaFin &&
      existente.horaInicio < candidata.horaFin
    );
  }

  private faltaDescanso(candidata: CrearReservaDto): boolean {

    const inicioCandidata = Number(candidata.horaInicio.split(':')[0]);
    const finCandidata = Number(candidata.horaFin.split(':')[0]);

    return this.getReservas().some(existente => {

      if (existente.espacioId !== candidata.espacioId) return false;
      if (existente.fecha !== candidata.fecha) return false;
      if (existente.estado === EstadoReserva.Cancelada) return false;

      const inicioExistente = Number(existente.horaInicio.split(':')[0]);
      const finExistente = Number(existente.horaFin.split(':')[0]);

      const candidataMuyPronto =
        inicioCandidata >= finExistente &&
        inicioCandidata < finExistente + this.HORAS_DESCANSO;

      const existenteMuyPronto =
        inicioExistente >= finCandidata &&
        inicioExistente < finCandidata + this.HORAS_DESCANSO;

      return candidataMuyPronto || existenteMuyPronto;
    });
  }

  private guardarReservas(reservas: Reserva[]): void {
    const texto = JSON.stringify(reservas);
    localStorage.setItem(this.LLAVE, texto);
  }
}
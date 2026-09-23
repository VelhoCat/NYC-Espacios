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

  // Política de anticipación mínima (HU-10). Confirmar cifra con el equipo.
  readonly ANTICIPACION_MINIMA_HORAS = 24;

  constructor() { }

  getReservas(): Reserva[] {
    const texto = localStorage.getItem(this.LLAVE);
    if (texto === null) {
      return [];
    }
    return JSON.parse(texto);
  }

  getReservasPorUsuario(usuarioId: string): Reserva[] {
    return this.getReservas().filter(r => r.usuarioId === usuarioId);
  }

  // Devuelve la Reserva creada, o un código que explica por qué se rechazó
  crearReserva(dto: CrearReservaDto): Reserva | 'CHOQUE' | 'DESCANSO' | 'DUPLICADO' {

    if (this.esDuplicado(dto)) {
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

  sePuedeCancelar(reserva: Reserva): boolean {
    if (reserva.estado === EstadoReserva.Cancelada) {
      return false;
    }
    const inicio = new Date(reserva.fecha + 'T' + reserva.horaInicio + ':00');
    const horasRestantes = (inicio.getTime() - Date.now()) / 3600000;
    return horasRestantes >= this.ANTICIPACION_MINIMA_HORAS;
  }

  cancelarReserva(id: string): boolean {
    const reservas = this.getReservas();
    const reserva = reservas.find(r => r.id === id);
    if (!reserva || !this.sePuedeCancelar(reserva)) {
      return false;
    }
    reserva.estado = EstadoReserva.Cancelada;
    this.guardarReservas(reservas);
    return true;
  }

  modificarReserva(
    id: string,
    cambios: { fecha: string; horaInicio: string; horaFin: string }
  ): Reserva | null {
    const reservas = this.getReservas();
    const reserva = reservas.find(r => r.id === id);
    if (!reserva) {
      return null;
    }
    const candidata = { ...reserva, ...cambios };
    if (this.hayChoque(candidata, id)) {
      return null;
    }
    reserva.fecha = cambios.fecha;
    reserva.horaInicio = cambios.horaInicio;
    reserva.horaFin = cambios.horaFin;
    this.guardarReservas(reservas);
    return reserva;
  }

  // Mismo usuario intentando la MISMA reserva exacta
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

  // idExcluida permite que una reserva en edición no choque consigo misma
  private hayChoque(candidata: CrearReservaDto, idExcluida?: string): boolean {
    return this.getReservas().some(existente =>
      existente.id !== idExcluida &&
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

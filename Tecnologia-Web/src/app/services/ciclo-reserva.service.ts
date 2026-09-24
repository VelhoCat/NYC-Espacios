import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, delay, map, of, throwError } from 'rxjs';

import { EstadoReserva } from '../models/estado-reserva';
import { ModificarReservaDto } from '../models/modificar-reserva-dto';
import { Reserva } from '../models/reserva';
import { PoliticaReservaService } from './politica-reserva.service';

const LLAVE_RESERVAS = 'reservas';
export const USUARIO_DEMO_ID = 'u1';

export interface NuevaReserva {
  espacioId: number;
  nombreEspacio: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  asistentes: number;
  proposito?: string;
  tarifaHora: number;
}

/** HU-07 a HU-10: operaciones posteriores a la creación de una reserva. */
@Injectable({ providedIn: 'root' })
export class CicloReservaService {

  private readonly reservas$ = new BehaviorSubject<Reserva[]>([]);

  constructor(private politica: PoliticaReservaService) {
    const guardadas = this.leer();
    if (localStorage.getItem(LLAVE_RESERVAS) === null) {
      this.guardar(this.crearDatosDemo());
    } else {
      this.reservas$.next(guardadas);
    }
  }

  listar(): Observable<Reserva[]> {
    return this.reservas$.asObservable();
  }

  listarPorUsuario(usuarioId: string): Observable<Reserva[]> {
    return this.listar().pipe(
      map(reservas => reservas.filter(reserva => reserva.usuarioId === usuarioId))
    );
  }

  obtenerPropia(id: string, usuarioId: string): Observable<Reserva | undefined> {
    return this.listar().pipe(
      map(reservas => reservas.find(reserva =>
        reserva.id === id && reserva.usuarioId === usuarioId
      ))
    );
  }

  crear(datos: NuevaReserva, usuarioId = USUARIO_DEMO_ID): Observable<Reserva> {
    if (!datos.fecha || !datos.horaInicio || !datos.horaFin) {
      return throwError(() => new Error('Debes completar la fecha y el horario.'));
    }
    if (datos.horaInicio >= datos.horaFin) {
      return throwError(() => new Error('La hora final debe ser posterior a la inicial.'));
    }
    if (!Number.isInteger(datos.asistentes) || datos.asistentes < 1) {
      return throwError(() => new Error('La cantidad de asistentes no es válida.'));
    }

    const inicio = new Date(`${datos.fecha}T${datos.horaInicio}:00`);
    const horasAnticipacion = (inicio.getTime() - Date.now()) / 3_600_000;
    if (Number.isNaN(inicio.getTime()) || horasAnticipacion < 24) {
      return throwError(() => new Error('La reserva debe hacerse con al menos 24 horas de anticipación.'));
    }

    const mismoEspacioYDia = this.reservas$.value.filter(reserva =>
      reserva.espacioId === datos.espacioId && reserva.fecha === datos.fecha
    );
    if (this.haySolapamiento(mismoEspacioYDia, datos.horaInicio, datos.horaFin)) {
      return throwError(() => new Error('El espacio ya está reservado en ese horario.'));
    }

    const reserva: Reserva = {
      ...datos,
      id: `res-${Date.now()}`,
      estado: EstadoReserva.Pendiente,
      usuarioId,
      fechaCreacion: new Date().toISOString(),
      costoTotal: this.calcularCosto(datos.tarifaHora, datos.horaInicio, datos.horaFin)
    };

    this.guardar([reserva, ...this.reservas$.value]);
    return of(reserva).pipe(delay(180));
  }

  haySolapamiento(
    reservas: Reserva[],
    inicio: string,
    fin: string,
    reservaIdExcluir?: string
  ): boolean {
    return reservas.some(reserva =>
      reserva.id !== reservaIdExcluir &&
      this.esVigente(reserva) &&
      inicio < reserva.horaFin &&
      fin > reserva.horaInicio
    );
  }

  modificar(
    id: string,
    usuarioId: string,
    cambios: ModificarReservaDto
  ): Observable<Reserva> {
    const actual = this.buscarPropia(id, usuarioId);
    if (!actual) {
      return throwError(() => new Error('Reserva no encontrada o sin autorización.'));
    }

    const reglaActual = this.politica.evaluarModificacion(actual);
    if (!reglaActual.permitida) {
      return throwError(() => new Error(reglaActual.motivo));
    }

    if (!cambios.fecha || !cambios.horaInicio || !cambios.horaFin) {
      return throwError(() => new Error('Debes completar la fecha y el horario.'));
    }
    if (cambios.horaInicio >= cambios.horaFin) {
      return throwError(() => new Error('La hora final debe ser posterior a la inicial.'));
    }

    const propuesta: Reserva = { ...actual, ...cambios };
    const reglaPropuesta = this.politica.evaluarModificacion(propuesta);
    if (!reglaPropuesta.permitida) {
      return throwError(() => new Error(reglaPropuesta.motivo));
    }

    const mismoEspacioYDia = this.reservas$.value.filter(reserva =>
      reserva.espacioId === actual.espacioId && reserva.fecha === cambios.fecha
    );
    if (this.haySolapamiento(
      mismoEspacioYDia,
      cambios.horaInicio,
      cambios.horaFin,
      actual.id
    )) {
      return throwError(() => new Error('El espacio ya está reservado en ese horario.'));
    }

    const actualizada: Reserva = {
      ...actual,
      ...cambios,
      estado: EstadoReserva.Pendiente,
      notaAdmin: undefined,
      costoTotal: actual.tarifaHora === undefined
        ? actual.costoTotal
        : this.calcularCosto(actual.tarifaHora, cambios.horaInicio, cambios.horaFin),
      fechaActualizacion: new Date().toISOString()
    };

    this.guardar(this.reservas$.value.map(reserva =>
      reserva.id === id ? actualizada : reserva
    ));
    return of(actualizada).pipe(delay(180));
  }

  cancelar(id: string, usuarioId: string): Observable<Reserva> {
    const actual = this.buscarPropia(id, usuarioId);
    if (!actual) {
      return throwError(() => new Error('Reserva no encontrada o sin autorización.'));
    }

    const regla = this.politica.evaluarCancelacion(actual);
    if (!regla.permitida) {
      return throwError(() => new Error(regla.motivo));
    }

    const ahora = new Date().toISOString();
    const cancelada: Reserva = {
      ...actual,
      estado: EstadoReserva.Cancelada,
      fechaActualizacion: ahora,
      fechaCancelacion: ahora
    };

    this.guardar(this.reservas$.value.map(reserva =>
      reserva.id === id ? cancelada : reserva
    ));
    return of(cancelada).pipe(delay(180));
  }

  /** Administración: aprueba una reserva pendiente. */
  aprobar(id: string, nota?: string): Observable<Reserva> {
    return this.cambiarEstadoAdmin(id, EstadoReserva.Confirmada, nota);
  }

  /** Administración: rechaza una reserva pendiente. */
  rechazar(id: string, nota?: string): Observable<Reserva> {
    return this.cambiarEstadoAdmin(id, EstadoReserva.Rechazada, nota);
  }

  private cambiarEstadoAdmin(
    id: string,
    estado: EstadoReserva,
    nota?: string
  ): Observable<Reserva> {
    const actual = this.reservas$.value.find(reserva => reserva.id === id);
    if (!actual) {
      return throwError(() => new Error('Reserva no encontrada.'));
    }
    if (actual.estado !== EstadoReserva.Pendiente) {
      return throwError(() => new Error('Solo se pueden resolver reservas pendientes.'));
    }

    const actualizada: Reserva = {
      ...actual,
      estado,
      notaAdmin: nota,
      fechaActualizacion: new Date().toISOString()
    };

    this.guardar(this.reservas$.value.map(reserva =>
      reserva.id === id ? actualizada : reserva
    ));
    return of(actualizada).pipe(delay(180));
  }

  private buscarPropia(id: string, usuarioId: string): Reserva | undefined {
    return this.reservas$.value.find(reserva =>
      reserva.id === id && reserva.usuarioId === usuarioId
    );
  }

  private esVigente(reserva: Reserva): boolean {
    return reserva.estado === EstadoReserva.Pendiente ||
      reserva.estado === EstadoReserva.Confirmada;
  }

  private leer(): Reserva[] {
    try {
      return JSON.parse(localStorage.getItem(LLAVE_RESERVAS) ?? '[]') as Reserva[];
    } catch {
      return [];
    }
  }

  private guardar(reservas: Reserva[]): void {
    localStorage.setItem(LLAVE_RESERVAS, JSON.stringify(reservas));
    this.reservas$.next(reservas);
  }

  private calcularCosto(tarifa: number, inicio: string, fin: string): number {
    const minutos = this.aMinutos(fin) - this.aMinutos(inicio);
    return Math.max(0, minutos / 60) * tarifa;
  }

  private aMinutos(hora: string): number {
    const [horas, minutos] = hora.split(':').map(Number);
    return (horas * 60) + minutos;
  }

  private crearDatosDemo(): Reserva[] {
    return [
      {
        id: 'res-demo-001',
        espacioId: 1,
        nombreEspacio: 'Cancha Deportiva Riverside',
        fecha: this.fechaFutura(4),
        horaInicio: '10:00',
        horaFin: '12:00',
        estado: EstadoReserva.Pendiente,
        asistentes: 18,
        proposito: 'Entrenamiento deportivo comunitario',
        usuarioId: USUARIO_DEMO_ID,
        fechaCreacion: new Date().toISOString(),
        tarifaHora: 25,
        costoTotal: 50
      },
      {
        id: 'res-demo-002',
        espacioId: 2,
        nombreEspacio: 'Salón Comunitario Brooklyn Heights',
        fecha: this.fechaFutura(7),
        horaInicio: '15:00',
        horaFin: '18:00',
        estado: EstadoReserva.Confirmada,
        asistentes: 45,
        proposito: 'Reunión de la junta de vecinos',
        usuarioId: USUARIO_DEMO_ID,
        fechaCreacion: new Date().toISOString(),
        tarifaHora: 40,
        costoTotal: 120
      }
    ];
  }

  private fechaFutura(dias: number): string {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + dias);
    const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }
}

import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, delay, map, of, throwError } from 'rxjs';

import { Espacio } from '../models/espacio.model';
import { EstadoReserva } from '../models/estado-reserva';
import { ModificarReservaDto } from '../models/modificar-reserva-dto';
import { Reserva } from '../models/reserva';
import { PoliticaReservaService } from './politica-reserva.service';

const LLAVE_RESERVAS = 'reservas';
const LLAVE_EVENTOS_DEMO_ACTUALIZADOS = 'reservasDemoEventosV1';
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
<<<<<<< Updated upstream
    const cargadas = this.leer();
    const antiguasDemo = new Set(['res-demo-001', 'res-demo-002']);
    let guardadas = cargadas.filter(reserva => !antiguasDemo.has(reserva.id));
    const tieneReservaPrueba = guardadas.some(reserva => reserva.id === 'res-demo-ocupada');
    const demoYaInicializada = localStorage.getItem('reservaDemoSembrada') === '1';

    if (!tieneReservaPrueba && !demoYaInicializada) {
      guardadas = [...this.crearDatosDemo(), ...guardadas];
      localStorage.setItem('reservaDemoSembrada', '1');
    }
    this.guardar(this.sinVencer(guardadas));

    // Si la aplicación sigue abierta, también limpia el historial al pasar el plazo.
    window.setInterval(() => this.limpiarVencidas(), 60_000);
=======
    const guardadas = this.leer();
    if (localStorage.getItem(LLAVE_RESERVAS) === null) {
      this.guardar(this.crearDatosDemo());
    } else {
      const tieneEventoDemo = guardadas.some(reserva => reserva.id === 'res-demo-002');
      const tieneNuevoEventoDemo = guardadas.some(reserva => reserva.id === 'res-demo-003');
      if (localStorage.getItem(LLAVE_EVENTOS_DEMO_ACTUALIZADOS) !== 'true' &&
          tieneEventoDemo && !tieneNuevoEventoDemo) {
        this.guardar([...guardadas, this.crearReservaDemoAdicional()]);
      } else {
        this.reservas$.next(guardadas);
      }
    }
    localStorage.setItem(LLAVE_EVENTOS_DEMO_ACTUALIZADOS, 'true');
>>>>>>> Stashed changes
  }

  listar(): Observable<Reserva[]> {
    this.limpiarVencidas();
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

  crear(datos: NuevaReserva, usuarioId = USUARIO_DEMO_ID, espacio?: Espacio): Observable<Reserva> {
    if (espacio?.habilitado === false) {
      return throwError(() => new Error('Este espacio está deshabilitado y no acepta nuevas reservas.'));
    }
    if (!datos.fecha || !datos.horaInicio || !datos.horaFin) {
      return throwError(() => new Error('Debes completar la fecha y el horario.'));
    }
    if (datos.horaInicio >= datos.horaFin) {
      return throwError(() => new Error('La hora final debe ser posterior a la inicial.'));
    }
    if (!Number.isInteger(datos.asistentes) || datos.asistentes < 1) {
      return throwError(() => new Error('La cantidad de asistentes no es válida.'));
    }

    // Política: de 1 a 4 horas consecutivas por reserva.
    const duracionMinutos = this.aMinutos(datos.horaFin) - this.aMinutos(datos.horaInicio);
    if (duracionMinutos > 240) {
      return throwError(() => new Error('Una reserva puede durar como máximo 4 horas consecutivas.'));
    }

    const inicio = new Date(`${datos.fecha}T${datos.horaInicio}:00`);
    const horasAnticipacion = (inicio.getTime() - Date.now()) / 3_600_000;
    if (Number.isNaN(inicio.getTime()) || horasAnticipacion < 24) {
      return throwError(() => new Error('La reserva debe hacerse con al menos 24 horas de anticipación.'));
    }

    // HU-14: aplica el calendario del espacio también si se envía una URL manipulada.
    if (espacio) {
      const dia = new Date(`${datos.fecha}T12:00:00`).getDay() || 7;
      const diasAbiertos = espacio.diasDisponibles ?? [1, 2, 3, 4, 5];
      if (!diasAbiertos.includes(dia)) {
        return throwError(() => new Error('El espacio no recibe reservas ese día.'));
      }
      if (datos.horaInicio < espacio.horaApertura || datos.horaFin > espacio.horaCierre) {
        return throwError(() => new Error('El horario está fuera de la apertura del espacio.'));
      }
    }

    const errorDisponibilidad = this.validarDisponibilidad(
      datos.espacioId, datos.fecha, datos.horaInicio, datos.horaFin, usuarioId
    );
    if (errorDisponibilidad) {
      return throwError(() => new Error(errorDisponibilidad));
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

  /** Valida disponibilidad aunque la solicitud provenga de una URL manipulada. */
  validarDisponibilidad(
    espacioId: number,
    fecha: string,
    horaInicio: string,
    horaFin: string,
    usuarioId: string
  ): string | null {
    const mismoEspacioYDia = this.reservas$.value.filter(reserva =>
      reserva.espacioId === espacioId && reserva.fecha === fecha
    );
    if (this.haySolapamiento(mismoEspacioYDia, horaInicio, horaFin)) {
      return 'El espacio ya está reservado en ese horario.';
    }
    if (this.violaSeparacion(mismoEspacioYDia, usuarioId, horaInicio, horaFin)) {
      return 'Debes dejar una separación de al menos 4 horas respecto a tus otras reservas de este espacio en el mismo día.';
    }
    return null;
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

  /** Verdadero si el rango queda a menos de 4 horas de otra reserva propia vigente. */
  private violaSeparacion(
    reservasDelDia: Reserva[],
    usuarioId: string,
    horaInicio: string,
    horaFin: string
  ): boolean {
    const margen = 4 * 60;
    const inicio = this.aMinutos(horaInicio);
    const fin = this.aMinutos(horaFin);

    return reservasDelDia.some(reserva =>
      reserva.usuarioId === usuarioId &&
      this.esVigente(reserva) &&
      inicio < this.aMinutos(reserva.horaFin) + margen &&
      fin > this.aMinutos(reserva.horaInicio) - margen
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

    const duracionMinutos = this.aMinutos(cambios.horaFin) - this.aMinutos(cambios.horaInicio);
    if (duracionMinutos > 240) {
      return throwError(() => new Error('Una reserva puede durar como máximo 4 horas consecutivas.'));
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
    if (this.violaSeparacion(
      mismoEspacioYDia.filter(reserva => reserva.id !== actual.id),
      usuarioId,
      cambios.horaInicio,
      cambios.horaFin
    )) {
      return throwError(() => new Error(
        'Debes dejar una separación de al menos 4 horas respecto a tus otras reservas de este espacio en el mismo día.'
      ));
    }

    const actualizada: Reserva = {
      ...actual,
      ...cambios,
      estado: EstadoReserva.Pendiente,
      notaAdmin: undefined,
      comprobante: undefined,
      reporte: undefined,
      fechaReporte: undefined,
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

  /** Administración: aprueba una reserva pendiente y emite su comprobante. */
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
      fechaActualizacion: new Date().toISOString(),
      comprobante: estado === EstadoReserva.Confirmada
        ? this.generarComprobante()
        : actual.comprobante
    };

    this.guardar(this.reservas$.value.map(reserva =>
      reserva.id === id ? actualizada : reserva
    ));
    return of(actualizada).pipe(delay(180));
  }

  /** Administración: publica (o reemplaza) el reporte cuando la reserva ya terminó. */
  publicarReporte(id: string, texto: string): Observable<Reserva> {
    const actual = this.reservas$.value.find(reserva => reserva.id === id);
    if (!actual) {
      return throwError(() => new Error('Reserva no encontrada.'));
    }
    if (actual.estado !== EstadoReserva.Confirmada) {
      return throwError(() => new Error('Solo se puede publicar un reporte sobre reservas confirmadas.'));
    }
    if (!this.terminoOcurrido(actual)) {
      return throwError(() => new Error('El reporte estará disponible cuando termine el horario reservado.'));
    }
    if (this.estaVencida(actual)) {
      return throwError(() => new Error('El plazo de tres días para reportar esta reserva ya venció.'));
    }
    if (!texto.trim()) {
      return throwError(() => new Error('El reporte no puede estar vacío.'));
    }

    const actualizada: Reserva = {
      ...actual,
      reporte: texto.trim(),
      fechaReporte: new Date().toISOString()
    };

    this.guardar(this.reservas$.value.map(reserva =>
      reserva.id === id ? actualizada : reserva
    ));
    return of(actualizada).pipe(delay(180));
  }

  /** Folio correlativo del comprobante, p. ej. NYC-2026-0003. */
  private generarComprobante(): string {
    const correlativo = this.reservas$.value
      .filter(reserva => reserva.comprobante !== undefined).length + 1;
    return `NYC-${new Date().getFullYear()}-${String(correlativo).padStart(4, '0')}`;
  }

  terminoOcurrido(reserva: Reserva, ahora = new Date()): boolean {
    const fin = new Date(`${reserva.fecha}T${reserva.horaFin}:00`);
    return !Number.isNaN(fin.getTime()) && fin.getTime() <= ahora.getTime();
  }

  puedePublicarReporte(reserva: Reserva, ahora = new Date()): boolean {
    return reserva.estado === EstadoReserva.Confirmada &&
      this.terminoOcurrido(reserva, ahora) && !this.estaVencida(reserva, ahora);
  }

  eliminarDelHistorial(id: string, usuarioId: string): Observable<void> {
    const actual = this.buscarPropia(id, usuarioId);
    if (!actual) {
      return throwError(() => new Error('Reserva no encontrada o sin autorización.'));
    }
    if (actual.estado === EstadoReserva.Pendiente || !this.terminoOcurrido(actual)) {
      return throwError(() => new Error('Solo puedes eliminar del historial una reserva cuyo horario ya terminó.'));
    }
    this.guardar(this.reservas$.value.filter(reserva => reserva.id !== id));
    return of(void 0).pipe(delay(180));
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

  private sinVencer(reservas: Reserva[], ahora = new Date()): Reserva[] {
    return reservas.filter(reserva => !this.estaVencida(reserva, ahora));
  }

  private estaVencida(reserva: Reserva, ahora = new Date()): boolean {
    // No purgar solicitudes pendientes: el administrador todavía debe resolverlas.
    if (reserva.estado === EstadoReserva.Pendiente) { return false; }
    const fin = new Date(`${reserva.fecha}T${reserva.horaFin}:00`);
    if (Number.isNaN(fin.getTime())) { return false; }
    return ahora.getTime() >= fin.getTime() + 3 * 24 * 60 * 60 * 1000;
  }

  private limpiarVencidas(): void {
    const actuales = this.reservas$.value;
    const limpias = this.sinVencer(actuales);
    if (limpias.length !== actuales.length) {
      this.guardar(limpias);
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
<<<<<<< Updated upstream
    // Reserva confirmada de hoy para probar el bloqueo del horario y el reporte tras su uso.
    // Se elige un bloque que ya terminó, dentro del rango diario habitual de los espacios.
    const horaFin = Math.max(9, Math.min(21, new Date().getHours()));
    const horaInicio = horaFin - 1;
    const inicioTexto = `${String(horaInicio).padStart(2, '0')}:00`;
    const finTexto = `${String(horaFin).padStart(2, '0')}:00`;
    return [{
      id: 'res-demo-ocupada',
      espacioId: 1,
      nombreEspacio: 'Espacio de prueba (primer espacio creado)',
      fecha: this.fechaFutura(0),
      horaInicio: inicioTexto,
      horaFin: finTexto,
      estado: EstadoReserva.Confirmada,
      asistentes: 12,
      proposito: 'Reserva de demostración para comprobar el horario y el reporte.',
      usuarioId: USUARIO_DEMO_ID,
      fechaCreacion: new Date().toISOString(),
      tarifaHora: 0,
      costoTotal: 0,
      comprobante: `NYC-${new Date().getFullYear()}-0001`
    }];
=======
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
        costoTotal: 120,
        comprobante: `NYC-${new Date().getFullYear()}-0001`
      },
      this.crearReservaDemoAdicional()
    ];
>>>>>>> Stashed changes
  }

  private crearReservaDemoAdicional(): Reserva {
    return {
      id: 'res-demo-003',
      espacioId: 3,
      nombreEspacio: 'Plaza Cívica Queens',
      fecha: this.fechaFutura(10),
      horaInicio: '17:00',
      horaFin: '19:00',
      estado: EstadoReserva.Confirmada,
      asistentes: 60,
      proposito: 'Feria cultural comunitaria',
      usuarioId: USUARIO_DEMO_ID,
      fechaCreacion: new Date().toISOString(),
      tarifaHora: 0,
      costoTotal: 0,
      comprobante: `NYC-${new Date().getFullYear()}-0002`
    };
  }

  private fechaFutura(dias: number): string {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + dias);
    const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }
}

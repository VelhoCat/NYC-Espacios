import { CommonModule } from '@angular/common';
import {
  Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output
} from '@angular/core';
import { Subscription } from 'rxjs';

import { Espacio } from '../../models/espacio.model';
import { EstadoReserva } from '../../models/estado-reserva';
import { Reserva } from '../../models/reserva';
import { AuthService } from '../../services/auth.service';
import { CicloReservaService } from '../../services/ciclo-reserva.service';

/** Rango horario elegido en la grilla semanal (1 a 4 horas consecutivas). */
export interface BloqueHorario {
  fecha: string;       // yyyy-mm-dd
  horaInicio: string;  // HH:00
  horaFin: string;     // HH:00
}

interface CeldaBloque extends BloqueHorario {
  ocupado: boolean;
  deshabilitado: boolean;
}

interface FilaHorario {
  hora: string;
  celdas: CeldaBloque[];
}

const NOMBRES_DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'];
const NOMBRES_MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Máximo de bloques consecutivos por reserva (política municipal). */
const MAX_BLOQUES = 4;

/** Separación mínima (horas) entre reservas propias del mismo espacio y día. */
const SEPARACION_HORAS = 4;

/**
 * Grilla de disponibilidad de lunes a viernes para un espacio.
 * Marca con ✕ los bloques con reservas vigentes.
 * En modo seleccionable permite elegir de 1 a 4 bloques CONSECUTIVOS del
 * mismo día (sin saltos) y emite el rango al confirmar; además deshabilita
 * los bloques a menos de 4 horas de las reservas propias del usuario.
 */
@Component({
  selector: 'app-horario-semana',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './horario-semana.component.html',
  styleUrls: ['./horario-semana.component.css']
})
export class HorarioSemanaComponent implements OnInit, OnChanges, OnDestroy {

  @Input() espacio!: Espacio;
  @Input() seleccionable = false;
  /** Horas mínimas de anticipación: los bloques más cercanos se deshabilitan. */
  @Input() anticipacionHoras = 0;

  @Output() seleccionBloque = new EventEmitter<BloqueHorario>();

  cabeceras: { fecha: string; etiqueta: string }[] = [];
  filas: FilaHorario[] = [];
  etiquetaSemana = '';
  desplazamientoSemanas = 0;

  /** Selección actual: día y horas consecutivas elegidas (ordenadas). */
  seleccionFecha: string | null = null;
  seleccionHoras: string[] = [];
  aviso = '';

  private reservas: Reserva[] = [];
  private sub?: Subscription;

  constructor(
    private cicloReserva: CicloReservaService,
    private auth: AuthService
  ) { }

  ngOnInit(): void {
    this.sub = this.cicloReserva.listar().subscribe(reservas => {
      this.reservas = reservas;
      this.construirSemana();
    });
  }

  ngOnChanges(): void {
    this.limpiarSeleccion();
    this.construirSemana();
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  cambiarSemana(paso: number): void {
    this.desplazamientoSemanas = Math.max(0, this.desplazamientoSemanas + paso);
    this.limpiarSeleccion();
    this.construirSemana();
  }

  // ───── Selección de bloques consecutivos ─────

  /**
   * Un clic agrega o quita bloques manteniendo SIEMPRE la continuidad:
   * - clic en un bloque suelto o de otro día: la selección parte de nuevo ahí;
   * - clic en el bloque anterior/siguiente al rango: lo extiende (máx. 4);
   * - clic en un extremo del rango: lo quita; en el medio: reinicia ahí.
   */
  elegir(celda: CeldaBloque): void {
    if (!this.seleccionable || celda.ocupado || celda.deshabilitado) {
      return;
    }
    this.aviso = '';

    // Otro día: la selección parte de nuevo en ese bloque.
    if (this.seleccionFecha !== celda.fecha) {
      this.seleccionFecha = celda.fecha;
      this.seleccionHoras = [celda.horaInicio];
      return;
    }

    const horas = [...this.seleccionHoras];
    const indice = horas.indexOf(celda.horaInicio);

    // Clic sobre un bloque ya elegido.
    if (indice !== -1) {
      if (indice === 0 || indice === horas.length - 1) {
        horas.splice(indice, 1);          // quitar un extremo mantiene la continuidad
        this.seleccionHoras = horas;
        if (horas.length === 0) {
          this.seleccionFecha = null;
        }
      } else {
        this.seleccionHoras = [celda.horaInicio];   // quitar el medio la rompería
      }
      return;
    }

    const hora = Number(celda.horaInicio.split(':')[0]);
    const primera = Number(horas[0].split(':')[0]);
    const ultima = Number(horas[horas.length - 1].split(':')[0]);

    if (hora === ultima + 1 || hora === primera - 1) {
      if (horas.length >= MAX_BLOQUES) {
        this.aviso = `Máximo ${MAX_BLOQUES} horas consecutivas por reserva.`;
        return;
      }
      this.seleccionHoras = hora === ultima + 1
        ? [...horas, celda.horaInicio]
        : [celda.horaInicio, ...horas];
      return;
    }

    // No es consecutivo (dejaría un salto): la selección parte de nuevo ahí.
    this.aviso = 'Los bloques deben ser consecutivos; la selección partió de nuevo.';
    this.seleccionHoras = [celda.horaInicio];
  }

  limpiarSeleccion(): void {
    this.seleccionFecha = null;
    this.seleccionHoras = [];
    this.aviso = '';
  }

  /** Emite el rango elegido como una sola reserva (inicio y fin). */
  confirmarSeleccion(): void {
    if (this.seleccionFecha === null || this.seleccionHoras.length === 0) {
      return;
    }
    const horaInicio = this.seleccionHoras[0];
    const finNumero = Number(this.seleccionHoras[this.seleccionHoras.length - 1].split(':')[0]) + 1;

    this.seleccionBloque.emit({
      fecha: this.seleccionFecha,
      horaInicio,
      horaFin: String(finNumero).padStart(2, '0') + ':00'
    });
  }

  estaSeleccionada(celda: CeldaBloque): boolean {
    return this.seleccionFecha === celda.fecha &&
      this.seleccionHoras.includes(celda.horaInicio);
  }

  get resumenSeleccion(): string {
    if (this.seleccionHoras.length === 0) {
      return '';
    }
    const inicio = this.seleccionHoras[0];
    const fin = Number(this.seleccionHoras[this.seleccionHoras.length - 1].split(':')[0]) + 1;
    const n = this.seleccionHoras.length;
    return `${inicio} – ${String(fin).padStart(2, '0')}:00 (${n} hora${n > 1 ? 's' : ''})`;
  }

  get fechaSeleccionLegible(): string {
    return this.seleccionFecha === null
      ? ''
      : this.seleccionFecha.split('-').reverse().join('/');
  }

  // ───── Construcción de la grilla ─────

  private construirSemana(): void {
    if (!this.espacio) {
      return;
    }

    const lunes = this.lunesDeSemana();
    this.cabeceras = NOMBRES_DIAS.map((nombre, i) => {
      const dia = new Date(lunes);
      dia.setDate(lunes.getDate() + i);
      return { fecha: this.aIso(dia), etiqueta: `${nombre} ${dia.getDate()}` };
    });

    this.filas = this.horasDelEspacio().map(hora => ({
      hora,
      celdas: this.cabeceras.map(c => this.crearCelda(c.fecha, hora))
    }));

    const viernes = new Date(lunes);
    viernes.setDate(lunes.getDate() + 4);
    this.etiquetaSemana =
      `${lunes.getDate()} ${NOMBRES_MESES[lunes.getMonth()]} – ` +
      `${viernes.getDate()} ${NOMBRES_MESES[viernes.getMonth()]}`;
  }

  /** Lunes de la semana mostrada; los fines de semana saltan a la siguiente. */
  private lunesDeSemana(): Date {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const lunes = new Date(hoy);
    lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));
    if (hoy.getDay() === 0 || hoy.getDay() === 6) {
      lunes.setDate(lunes.getDate() + 7);
    }

    lunes.setDate(lunes.getDate() + this.desplazamientoSemanas * 7);
    return lunes;
  }

  /** Bloques de una hora entre la apertura y el cierre del espacio. */
  private horasDelEspacio(): string[] {
    const apertura = Number(this.espacio.horaApertura.split(':')[0]);
    const cierre = Number(this.espacio.horaCierre.split(':')[0]);

    const horas: string[] = [];
    for (let h = apertura; h < cierre; h++) {
      horas.push(String(h).padStart(2, '0') + ':00');
    }
    return horas;
  }

  private crearCelda(fecha: string, horaInicio: string): CeldaBloque {
    const horaFin = String(Number(horaInicio.split(':')[0]) + 1).padStart(2, '0') + ':00';

    const ocupado = this.reservas.some(reserva =>
      reserva.espacioId === this.espacio.id &&
      reserva.fecha === fecha &&
      this.esVigente(reserva) &&
      horaInicio < reserva.horaFin &&
      horaFin > reserva.horaInicio
    );

    // HU-14: fuera de los días disponibles del espacio no se puede reservar.
    const diaSemana = new Date(`${fecha}T12:00:00`).getDay();
    const diasAbiertos = this.espacio.diasDisponibles ?? [1, 2, 3, 4, 5];
    const cerrado = !diasAbiertos.includes(diaSemana);

    const inicio = new Date(`${fecha}T${horaInicio}:00`);
    const muyPronto =
      inicio.getTime() < Date.now() + this.anticipacionHoras * 3_600_000;

    return {
      fecha, horaInicio, horaFin, ocupado,
      deshabilitado: this.espacio.habilitado === false || cerrado || muyPronto ||
        (this.seleccionable && this.cercaDeReservaPropia(fecha, horaInicio, horaFin))
    };
  }

  /**
   * Política municipal: entre reservas propias del mismo espacio y día
   * debe quedar una separación de al menos 4 horas.
   */
  private cercaDeReservaPropia(fecha: string, horaInicio: string, horaFin: string): boolean {
    const usuario = this.auth.getUsuarioActual();
    if (usuario === null) {
      return false;
    }

    const inicio = this.aMinutos(horaInicio);
    const fin = this.aMinutos(horaFin);
    const margen = SEPARACION_HORAS * 60;

    return this.reservas.some(reserva =>
      reserva.usuarioId === usuario.id &&
      reserva.espacioId === this.espacio.id &&
      reserva.fecha === fecha &&
      this.esVigente(reserva) &&
      inicio < this.aMinutos(reserva.horaFin) + margen &&
      fin > this.aMinutos(reserva.horaInicio) - margen
    );
  }

  private aMinutos(hora: string): number {
    const [horas, minutos] = hora.split(':').map(Number);
    return (horas * 60) + minutos;
  }

  private esVigente(reserva: Reserva): boolean {
    return reserva.estado === EstadoReserva.Pendiente ||
      reserva.estado === EstadoReserva.Confirmada;
  }

  private aIso(fecha: Date): string {
    const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }
}

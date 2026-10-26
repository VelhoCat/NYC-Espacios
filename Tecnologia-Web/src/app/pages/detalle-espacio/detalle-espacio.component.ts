import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { Espacio } from '../../models/espacio.model';
import { ETIQUETA_TIPO_ESPACIO } from '../../models/tipoespacio.enum';
import { EspacioService } from '../../services/espacio.service';
import { CicloReservaService } from '../../services/ciclo-reserva.service';
import { AuthService } from '../../services/auth.service';
import { BloqueHorario } from '../../components/horario-semana/horario-semana.component';

@Component({
  selector: 'app-detalle-espacio',
  templateUrl: './detalle-espacio.component.html',
  styleUrls: ['./detalle-espacio.component.css']
})
export class DetalleEspacioComponent implements OnInit, OnDestroy {

  espacio: Espacio | null = null;
  readonly etiquetaTipo = ETIQUETA_TIPO_ESPACIO;

  /** Flujo de reserva: 1 = elegir horario, 2 = completar la solicitud. */
  paso: 1 | 2 = 1;
  /** Rango elegido en la grilla: de 1 a 4 horas consecutivas. */
  bloque: BloqueHorario | null = null;

  /** Cota superior del rango de asistentes elegido (0 = sin elegir). */
  asistentes: number = 0;
  proposito: string = '';
  enviando: boolean = false;

  // --- Notificacion (Benjamin) ---
  mensaje: string = '';
  tipoMensaje: 'exito' | 'error' | 'advertencia' = 'error';
  mostrarMensaje: boolean = false;
  private mensajeTimeout: any;

  constructor(
    private route: ActivatedRoute,
    private espacioService: EspacioService,
    private cicloReserva: CicloReservaService,
    private auth: AuthService
  ) { }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    this.espacioService.obtenerPorId(id, true).subscribe({
      next: espacio => {
        this.espacio = espacio;
        this.precargarBloqueDesdeUrl();
      },
      error: (e: Error) => this.mostrarNotificacion(e.message, 'error')
    });
  }

  /**
   * Reserva rápida del inicio: si la URL trae ?fecha=...&hora=...,
   * el bloque llega preseleccionado y se salta directo al paso 2.
   */
  private precargarBloqueDesdeUrl(): void {
    const fecha = this.route.snapshot.queryParamMap.get('fecha');
    const hora = this.route.snapshot.queryParamMap.get('hora');
    if (!fecha || !hora) {
      return;
    }
    // URL mal armada: se ignora y el usuario se queda en el paso 1 (grilla).
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{2}:00$/.test(hora)) {
      return;
    }

    const horasParam = Number(this.route.snapshot.queryParamMap.get('horas') ?? 1);
    const inicioMatch = /^(?:[01]\d|2[0-3]):00$/.test(hora);
    if (!inicioMatch || !Number.isInteger(horasParam) || horasParam < 1 || horasParam > 4) {
      this.mostrarNotificacion('El horario del enlace no es válido. Elige un bloque disponible.', 'advertencia');
      return;
    }

    const inicioHora = Number(hora.slice(0, 2));
    const horaFinNumero = inicioHora + horasParam;
    const horaFin = String(horaFinNumero).padStart(2, '0') + ':00';
    const fechaObj = new Date(`${fecha}T12:00:00`);
    const fechaValida = !Number.isNaN(fechaObj.getTime()) && fechaObj.toISOString().slice(0, 10) === fecha;
    const diaSemana = fechaObj.getDay() || 7;
    const diasDisponibles = this.espacio?.diasDisponibles ?? [1, 2, 3, 4, 5];
    const apertura = Number(this.espacio?.horaApertura.slice(0, 2));
    const cierre = Number(this.espacio?.horaCierre.slice(0, 2));
    const validoEnEspacio = fechaValida && diasDisponibles.includes(diaSemana) &&
      inicioHora >= apertura && horaFinNumero <= cierre && horaFinNumero <= 24 &&
      new Date(`${fecha}T${hora}:00`).getTime() >= Date.now() + 24 * 3_600_000;

    const usuario = this.auth.getUsuarioActual();
    const conflicto = usuario && this.cicloReserva.validarDisponibilidad(
      this.espacio!.id, fecha, hora, horaFin, usuario.id
    );
    if (!validoEnEspacio || conflicto) {
      this.mostrarNotificacion(
        conflicto ?? 'Ese horario no está disponible. Elige un bloque libre dentro del horario del espacio.',
        'advertencia'
      );
      return;
    }

    this.bloque = { fecha, horaInicio: hora, horaFin };
    this.paso = 2;
  }

  ngOnDestroy(): void {
    if (this.mensajeTimeout) {
      clearTimeout(this.mensajeTimeout);
    }
  }

  /** Las reglas se guardan como texto con saltos de linea; aqui se listan. */
  get reglasLista(): string[] {
    if (!this.espacio || !this.espacio.reglas) {
      return [];
    }
    return this.espacio.reglas.split('\n').filter(r => r.trim() !== '');
  }

  /** Paso 1 → 2: rango confirmado en la grilla semanal (1 a 4 horas seguidas). */
  elegirBloque(bloque: BloqueHorario): void {
    this.bloque = bloque;
    this.paso = 2;
  }

  cambiarHorario(): void {
    this.paso = 1;
  }

  /** Horas que dura el rango elegido. */
  get duracionHoras(): number {
    if (!this.bloque) {
      return 0;
    }
    return Number(this.bloque.horaFin.split(':')[0]) -
      Number(this.bloque.horaInicio.split(':')[0]);
  }

  get costoEstimado(): number {
    return (this.espacio?.tarifaHora ?? 0) * this.duracionHoras;
  }

  /**
   * Rangos de asistentes (los mismos del filtro de capacidad),
   * recortados a la capacidad máxima del espacio.
   */
  get rangosAsistentes(): { etiqueta: string; valor: number }[] {
    const capacidad = this.espacio?.capacidad ?? 0;
    if (capacidad < 1) {
      return [];
    }

    const limites = [50, 100, 200];
    const rangos: { etiqueta: string; valor: number }[] = [];
    let inferior = 1;

    for (const limite of limites) {
      if (capacidad <= limite) {
        rangos.push({ etiqueta: `${inferior}–${capacidad}`, valor: capacidad });
        return rangos;
      }
      rangos.push({ etiqueta: `${inferior}–${limite}`, valor: limite });
      inferior = limite + 1;
    }

    rangos.push({ etiqueta: `${inferior}–${capacidad}`, valor: capacidad });
    return rangos;
  }

  seleccionarAsistentes(valor: number): void {
    this.asistentes = valor;
  }

  fechaLegible(fecha: string): string {
    return fecha.split('-').reverse().join('/');
  }

  solicitarReserva(): void {
    if (!this.espacio || !this.bloque) {
      return;
    }
    if (this.asistentes < 1 || this.asistentes > this.espacio.capacidad) {
      this.mostrarNotificacion('Selecciona el rango de asistentes.', 'advertencia');
      return;
    }

    const usuario = this.auth.getUsuarioActual();
    if (usuario === null) {
      this.mostrarNotificacion('Debes iniciar sesión para reservar.', 'error');
      return;
    }

    this.enviando = true;
    this.cicloReserva.crear({
      espacioId: this.espacio.id,
      nombreEspacio: this.espacio.nombre,
      fecha: this.bloque.fecha,
      horaInicio: this.bloque.horaInicio,
      horaFin: this.bloque.horaFin,
      asistentes: this.asistentes,
      proposito: this.proposito.trim() || undefined,
      tarifaHora: this.espacio.tarifaHora
    }, usuario.id, this.espacio).subscribe({
      next: () => {
        this.enviando = false;
        this.paso = 1;
        this.bloque = null;
        this.proposito = '';
        this.asistentes = 0;
        this.mostrarNotificacion(
          'Solicitud enviada. Cuando la municipalidad la apruebe, el comprobante quedará en tu perfil.',
          'exito'
        );
      },
      error: (e: Error) => {
        this.enviando = false;
        this.mostrarNotificacion(e.message, 'error');
      }
    });
  }

  private mostrarNotificacion(
    texto: string,
    tipo: 'exito' | 'error' | 'advertencia' = 'error'
  ): void {
    this.mensaje = texto;
    this.tipoMensaje = tipo;
    this.mostrarMensaje = true;

    if (this.mensajeTimeout) {
      clearTimeout(this.mensajeTimeout);
    }

    this.mensajeTimeout = setTimeout(() => {
      this.mostrarMensaje = false;
    }, 6000);
  }

  cerrarMensaje(): void {
    this.mostrarMensaje = false;
    if (this.mensajeTimeout) {
      clearTimeout(this.mensajeTimeout);
    }
  }
}

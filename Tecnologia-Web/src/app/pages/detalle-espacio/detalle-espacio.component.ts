import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { Espacio } from '../../models/espacio.model';
import { ETIQUETA_TIPO_ESPACIO } from '../../models/tipoespacio.enum';
import { EspacioService } from '../../services/espacio.service';
import { CicloReservaService } from '../../services/ciclo-reserva.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-detalle-espacio',
  templateUrl: './detalle-espacio.component.html',
  styleUrls: ['./detalle-espacio.component.css']
})
export class DetalleEspacioComponent implements OnInit, OnDestroy {

  espacio: Espacio | null = null;
  readonly etiquetaTipo = ETIQUETA_TIPO_ESPACIO;

  mostrarReserva: boolean = false;
  enviando: boolean = false;

  fechaReserva: string = '';
  horaInicio: string = '';
  horaFin: string = '';
  asistentes: number = 1;
  proposito: string = '';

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

    this.espacioService.obtenerPorId(id).subscribe({
      next: espacio => this.espacio = espacio,
      error: (e: Error) => this.mostrarNotificacion(e.message, 'error')
    });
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

  mostrarFormularioReserva(): void {
    this.mostrarReserva = true;
  }

  solicitarReserva(): void {
    if (!this.espacio) {
      return;
    }
    if (!this.fechaReserva || !this.horaInicio || !this.horaFin) {
      this.mostrarNotificacion('Completa fecha y horario antes de solicitar.', 'advertencia');
      return;
    }
    if (this.horaFin <= this.horaInicio) {
      this.mostrarNotificacion('La hora de término debe ser mayor que la de inicio.', 'advertencia');
      return;
    }

    const horaInicioNum = Number(this.horaInicio.split(':')[0]);
    const horaFinNum = Number(this.horaFin.split(':')[0]);

    if (horaFinNum - horaInicioNum > 4) {
      this.mostrarNotificacion('No se permite reservar más de 4 horas seguidas.', 'advertencia');
      return;
    }
    if (!Number.isInteger(this.asistentes) || this.asistentes < 1 || this.asistentes > this.espacio.capacidad) {
      this.mostrarNotificacion('La cantidad de asistentes debe estar entre 1 y ' + this.espacio.capacidad + '.', 'advertencia');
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
      fecha: this.fechaReserva,
      horaInicio: this.horaInicio,
      horaFin: this.horaFin,
      asistentes: this.asistentes,
      proposito: this.proposito.trim() || undefined,
      tarifaHora: this.espacio.tarifaHora
    }, usuario.id).subscribe({
      next: () => {
        this.enviando = false;
        this.mostrarReserva = false;
        this.mostrarNotificacion('Solicitud enviada. Queda pendiente de aprobación.', 'exito');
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
    }, 4000);
  }

  cerrarMensaje(): void {
    this.mostrarMensaje = false;
    if (this.mensajeTimeout) {
      clearTimeout(this.mensajeTimeout);
    }
  }
}

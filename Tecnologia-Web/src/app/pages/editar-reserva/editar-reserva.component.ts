import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, take } from 'rxjs';

import { EstadoReserva } from '../../models/estado-reserva';
import { ModificarReservaDto } from '../../models/modificar-reserva-dto';
import { BLOQUES_HORARIOS, Reserva } from '../../models/reserva';
<<<<<<< Updated upstream
import { CicloReservaService } from '../../services/ciclo-reserva.service';
import { AuthService } from '../../services/auth.service';
=======
import { AuthService } from '../../services/auth.service';
import { CicloReservaService } from '../../services/ciclo-reserva.service';
>>>>>>> Stashed changes
import { PoliticaReservaService } from '../../services/politica-reserva.service';

@Component({
  selector: 'app-editar-reserva',
  templateUrl: './editar-reserva.component.html',
  styleUrls: ['./editar-reserva.component.css']
})
export class EditarReservaComponent implements OnInit, OnDestroy {

  reserva: Reserva | null = null;
  todasLasReservas: Reserva[] = [];
  fecha = '';
  horaInicio = '';
  horaFin = '';
  cargando = true;
  guardando = false;
  errorCarga = '';
  mensajeError = '';
  motivoBloqueo = '';
  readonly horasInicio = BLOQUES_HORARIOS.slice(0, -1);
  readonly hoy = this.fechaLocal(new Date());

  private readonly subs = new Subscription();

  constructor(
    private ruta: ActivatedRoute,
    private router: Router,
    private cicloReserva: CicloReservaService,
    private politica: PoliticaReservaService,
    private auth: AuthService
  ) {}

  ngOnInit(): void {
    const id = this.ruta.snapshot.paramMap.get('id');
    if (!id) {
      this.errorCarga = 'No fue posible identificar la reserva.';
      this.cargando = false;
      return;
    }

    this.subs.add(this.cicloReserva.listar().subscribe(
      reservas => this.todasLasReservas = reservas
    ));

    const usuario = this.auth.getUsuarioActual();
<<<<<<< Updated upstream
    if (!usuario) { this.errorCarga = 'Debes iniciar sesión.'; this.cargando = false; return; }
=======
    if (!usuario) {
      this.errorCarga = 'Debes iniciar sesión para modificar una reserva.';
      this.cargando = false;
      return;
    }
>>>>>>> Stashed changes
    this.subs.add(
      this.cicloReserva.obtenerPropia(id, usuario.id).pipe(take(1))
        .subscribe(reserva => {
          if (!reserva) {
            this.errorCarga = 'La reserva no existe o no pertenece al usuario actual.';
            this.cargando = false;
            return;
          }

          this.reserva = reserva;
          this.fecha = reserva.fecha;
          this.horaInicio = reserva.horaInicio;
          this.horaFin = reserva.horaFin;
          const regla = this.politica.evaluarModificacion(reserva);
          this.motivoBloqueo = regla.permitida ? '' : (regla.motivo ?? 'No se puede modificar.');
          this.cargando = false;
        })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  get horasFin(): string[] {
    return BLOQUES_HORARIOS.filter(hora => hora > this.horaInicio);
  }

  get haySolapamiento(): boolean {
    if (!this.reserva || !this.fecha || !this.horaInicio || !this.horaFin) {
      return false;
    }

    const mismoEspacioYDia = this.todasLasReservas.filter(otra =>
      otra.espacioId === this.reserva!.espacioId &&
      otra.fecha === this.fecha &&
      (otra.estado === EstadoReserva.Pendiente || otra.estado === EstadoReserva.Confirmada)
    );
    return this.cicloReserva.haySolapamiento(
      mismoEspacioYDia,
      this.horaInicio,
      this.horaFin,
      this.reserva.id
    );
  }

  get costoEstimado(): number | undefined {
    if (this.reserva?.tarifaHora === undefined || !this.horaInicio || !this.horaFin) {
      return undefined;
    }
    const minutos = this.aMinutos(this.horaFin) - this.aMinutos(this.horaInicio);
    return Math.max(0, minutos / 60) * this.reserva.tarifaHora;
  }

  alCambiarInicio(): void {
    if (this.horaFin && this.horaFin <= this.horaInicio) {
      this.horaFin = '';
    }
  }

  guardar(): void {
    if (!this.reserva) { return; }
    this.mensajeError = '';
    const usuario = this.auth.getUsuarioActual();
    if (!usuario) {
      this.mensajeError = 'Debes iniciar sesión para modificar una reserva.';
      return;
    }

    if (!this.fecha || !this.horaInicio || !this.horaFin) {
      this.mensajeError = 'Completa la fecha y el horario.';
      return;
    }
    if (this.haySolapamiento) {
      this.mensajeError = 'El espacio ya está reservado en ese horario.';
      return;
    }

    const cambios: ModificarReservaDto = {
      fecha: this.fecha,
      horaInicio: this.horaInicio,
      horaFin: this.horaFin
    };

    const usuario = this.auth.getUsuarioActual();
    if (!usuario) { this.mensajeError = 'Debes iniciar sesión.'; return; }
    this.guardando = true;
    this.cicloReserva.modificar(this.reserva.id, usuario.id, cambios)
      .subscribe({
        next: actualizada => {
          this.guardando = false;
          this.router.navigate(['/reservas', actualizada.id]);
        },
        error: (error: Error) => {
          this.guardando = false;
          this.mensajeError = error.message;
        }
      });
  }

  private aMinutos(hora: string): number {
    const [horas, minutos] = hora.split(':').map(Number);
    return horas * 60 + minutos;
  }

  private fechaLocal(fecha: Date): string {
    const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }
}

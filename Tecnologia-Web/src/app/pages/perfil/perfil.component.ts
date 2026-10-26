import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';

import { CONFIG_ESTADO } from '../../models/estado-reserva';
import { ReporteCiudadano } from '../../models/reporte-ciudadano';
import { Reserva } from '../../models/reserva';
import { Usuario } from '../../models/usuario';
import { AuthService } from '../../services/auth.service';
import { CicloReservaService } from '../../services/ciclo-reserva.service';
import { ReporteCiudadanoService } from '../../services/reporte-ciudadano.service';

@Component({
  selector: 'app-perfil',
  templateUrl: './perfil.component.html',
  styleUrls: ['./perfil.component.css']
})
export class PerfilComponent implements OnInit, OnDestroy {
  usuario: Usuario | null = null;
  nombre = '';
  nuevaClave = '';
  reservas: Reserva[] = [];
  reportes: ReporteCiudadano[] = [];
  reservaSeleccionadaId = '';
  asunto = '';
  descripcion = '';
  mensaje = '';
  error = '';

  readonly configEstado = CONFIG_ESTADO;
  private readonly subs: Subscription[] = [];

  get inicialesNombre(): string {
    return this.nombre
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(nombre => nombre.charAt(0))
      .join('')
      .toUpperCase() || 'U';
  }

  constructor(
    public auth: AuthService,
    private cicloReserva: CicloReservaService,
    private reportesService: ReporteCiudadanoService
  ) {}

  ngOnInit(): void {
    this.usuario = this.auth.getUsuarioActual();
    if (!this.usuario) {
      return;
    }
    this.nombre = this.usuario.nombre;
    if (this.auth.esAdmin()) {
      return;
    }
    this.subs.push(
      this.cicloReserva.listarPorUsuario(this.usuario.id).subscribe(reservas => {
        this.reservas = [...reservas].sort((a, b) =>
          `${b.fecha}${b.horaInicio}`.localeCompare(`${a.fecha}${a.horaInicio}`)
        );
        if (!this.reservas.some(reserva => reserva.id === this.reservaSeleccionadaId)) {
          this.reservaSeleccionadaId = this.reservas[0]?.id ?? '';
        }
      }),
      this.reportesService.listar().subscribe(reportes => {
        this.reportes = reportes.filter(reporte => reporte.usuarioId === this.usuario?.id);
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach(sub => sub.unsubscribe());
  }

  guardarNombre(): void {
    this.mensaje = '';
    this.error = '';
    if (!this.usuario || !this.nombre.trim()) {
      this.error = 'Ingresa un nombre para guardar los cambios.';
      return;
    }

    try {
      const actualizado = this.auth.actualizarPerfil(this.nombre, this.nuevaClave);
      if (!actualizado) {
        this.error = 'No se pudo actualizar el perfil.';
        return;
      }
      this.usuario = actualizado;
      this.nombre = actualizado.nombre;
      this.nuevaClave = '';
      this.mensaje = 'Tus datos se actualizaron correctamente.';
    } catch (error) {
      this.error = error instanceof Error
        ? `No se pudo guardar el perfil: ${error.message}`
        : 'No se pudo guardar el perfil.';
    }
  }

  enviarReporte(): void {
    this.mensaje = '';
    this.error = '';
    if (!this.usuario) {
      this.error = 'No se pudo identificar tu sesión.';
      return;
    }
    const reserva = this.reservas.find(item => item.id === this.reservaSeleccionadaId);
    if (!reserva) {
      this.error = 'Selecciona una de tus reservas.';
      return;
    }

    try {
      this.reportesService.crear(reserva, this.usuario, this.asunto, this.descripcion);
      this.asunto = '';
      this.descripcion = '';
      this.mensaje = 'Tu reporte fue enviado a administración.';
    } catch (error) {
      this.error = error instanceof Error
        ? error.message
        : 'No se pudo enviar el reporte.';
    }
  }

  fechaLegible(fecha: string): string {
    return fecha.split('-').reverse().join('/');
  }
}

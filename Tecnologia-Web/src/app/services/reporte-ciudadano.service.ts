import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

import { ReporteCiudadano } from '../models/reporte-ciudadano';
import { Reserva } from '../models/reserva';
import { Usuario } from '../models/usuario';

const LLAVE_REPORTES_CIUDADANOS = 'reportesCiudadanos';

function esReporteCiudadano(valor: unknown): valor is ReporteCiudadano {
  if (valor === null || typeof valor !== 'object') {
    return false;
  }
  const reporte = valor as Record<string, unknown>;
  return ['id', 'reservaId', 'usuarioId', 'nombreUsuario', 'correoUsuario',
    'nombreEspacio', 'fechaReserva', 'asunto', 'descripcion', 'fechaCreacion']
    .every(campo => typeof reporte[campo] === 'string');
}

@Injectable({ providedIn: 'root' })
export class ReporteCiudadanoService {
  private readonly reportes$ = new BehaviorSubject<ReporteCiudadano[]>(this.leer());

  listar(): Observable<ReporteCiudadano[]> {
    return this.reportes$.asObservable();
  }

  crear(reserva: Reserva, usuario: Usuario, asunto: string, descripcion: string): ReporteCiudadano {
    const asuntoLimpio = asunto.trim();
    const descripcionLimpia = descripcion.trim();
    if (reserva.usuarioId !== usuario.id) {
      throw new Error('Solo puedes reportar una de tus propias reservas.');
    }
    if (!asuntoLimpio || !descripcionLimpia) {
      throw new Error('Completa el asunto y la descripción del reporte.');
    }

    const reporte: ReporteCiudadano = {
      id: `reporte-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      reservaId: reserva.id,
      usuarioId: usuario.id,
      nombreUsuario: usuario.nombre,
      correoUsuario: usuario.correo,
      nombreEspacio: reserva.nombreEspacio,
      fechaReserva: reserva.fecha,
      asunto: asuntoLimpio,
      descripcion: descripcionLimpia,
      fechaCreacion: new Date().toISOString()
    };
    this.guardar([reporte, ...this.reportes$.value]);
    return reporte;
  }

  private leer(): ReporteCiudadano[] {
    const texto = localStorage.getItem(LLAVE_REPORTES_CIUDADANOS);
    if (texto === null) {
      return [];
    }

    const reportes: unknown = JSON.parse(texto);
    if (!Array.isArray(reportes) || !reportes.every(esReporteCiudadano)) {
      throw new Error('Los reportes recibidos no tienen un formato válido.');
    }
    return reportes;
  }

  private guardar(reportes: ReporteCiudadano[]): void {
    localStorage.setItem(LLAVE_REPORTES_CIUDADANOS, JSON.stringify(reportes));
    this.reportes$.next(reportes);
  }
}

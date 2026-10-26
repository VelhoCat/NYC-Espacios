import { Component, OnDestroy, OnInit } from '@angular/core';
import { combineLatest, Subscription } from 'rxjs';

import { EstadoReserva } from '../../models/estado-reserva';
import { Espacio } from '../../models/espacio.model';
import { Reserva } from '../../models/reserva';
import { CicloReservaService } from '../../services/ciclo-reserva.service';
import { EspacioService } from '../../services/espacio.service';

interface ServicioMunicipal {
  nombre: string;
  descripcion: string;
  ruta: string | null;
}

interface LaminaInicio {
  tipo: 'Noticia' | 'Servicio';
  titulo: string;
  descripcion: string;
  detalle: string;
  enlace: string;
  ruta: string;
  tema: number;
}

interface EventoInicio {
  titulo: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  espacioId: number;
  lugar: string;
}

@Component({
  selector: 'app-inicio',
  templateUrl: './inicio.component.html',
  styleUrls: ['./inicio.component.css']
})
export class InicioComponent implements OnInit, OnDestroy {
  readonly laminas: LaminaInicio[] = [
    {
      tipo: 'Noticia',
      titulo: 'Ya puedes reservar espacios públicos en línea',
      descripcion: 'Conoce las canchas, salones y otros espacios disponibles para tus actividades.',
      detalle: 'Servicio digital disponible',
      enlace: 'Explorar espacios',
      ruta: '/espacios',
      tema: 1
    },
    {
      tipo: 'Servicio',
      titulo: 'Revisa el estado de tus reservas',
      descripcion: 'Consulta tus solicitudes y sus detalles desde tu perfil.',
      detalle: 'Tus trámites en un solo lugar',
      enlace: 'Ver mis reservas',
      ruta: '/perfil',
      tema: 2
    },
    {
      tipo: 'Noticia',
      titulo: 'Encuentra un lugar para tu próxima actividad',
      descripcion: 'Explora los espacios municipales y elige el que mejor se ajuste a lo que necesitas.',
      detalle: 'Espacios públicos de Nueva York',
      enlace: 'Ver catálogo',
      ruta: '/espacios',
      tema: 3
    }
  ];
  eventoActivo = 0;
  eventos: EventoInicio[] = [];

  readonly servicios: ServicioMunicipal[] = [
    {
      nombre: 'Espacios Públicos',
      descripcion: 'Reserva canchas, salones comunitarios, plazas y otros espacios de la ciudad.',
      ruta: '/espacios'
    },
    {
      nombre: 'Permisos y patentes',
      descripcion: 'Solicita y renueva permisos y patentes municipales.',
      ruta: null
    },
    {
      nombre: 'Pagos municipales',
      descripcion: 'Paga contribuciones y otros derechos municipales.',
      ruta: null
    },
    {
      nombre: 'Reclamos',
      descripcion: 'Reporta problemas de tu barrio y consulta su estado.',
      ruta: null
    },
    {
      nombre: 'Biblioteca y cultura',
      descripcion: 'Conoce las actividades y servicios culturales de la ciudad.',
      ruta: null
    }
  ];

  private readonly subs = new Subscription();
  private temporizador?: ReturnType<typeof setInterval>;

  constructor(
    private cicloReserva: CicloReservaService,
    private espacioService: EspacioService
  ) {}

  ngOnInit(): void {
    this.subs.add(
      combineLatest([
        this.cicloReserva.listar(),
        this.espacioService.listar()
      ]).subscribe(([reservas, espacios]) => {
        this.eventos = this.proximosEventos(reservas, espacios);
      })
    );
    this.reanudarCarrusel();
  }

  ngOnDestroy(): void {
    this.pausarCarrusel();
    this.subs.unsubscribe();
  }

  pausarCarrusel(): void {
    clearInterval(this.temporizador);
  }

  reanudarCarrusel(): void {
    this.pausarCarrusel();
    this.temporizador = setInterval(() => {
      this.eventoActivo = (this.eventoActivo + 1) % this.laminas.length;
    }, 6000);
  }

  mostrarEventoAnterior(): void {
    this.mostrarEvento(this.eventoActivo - 1);
  }

  mostrarEventoSiguiente(): void {
    this.mostrarEvento(this.eventoActivo + 1);
  }

  mostrarEvento(indice: number): void {
    this.eventoActivo = (indice + this.laminas.length) % this.laminas.length;
    this.reanudarCarrusel();
  }

  fechaLegible(fecha: string): string {
    return new Intl.DateTimeFormat('es', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    }).format(new Date(fecha + 'T12:00:00'));
  }

  mesCorto(fecha: string): string {
    return new Intl.DateTimeFormat('es', { month: 'short' }).format(new Date(fecha + 'T12:00:00'));
  }

  private proximosEventos(reservas: Reserva[], espacios: Espacio[]): EventoInicio[] {
    const ahora = new Date();
    const hoy = this.fechaLocal(ahora);
    const horaActual = String(ahora.getHours()).padStart(2, '0') + ':' +
      String(ahora.getMinutes()).padStart(2, '0');
    const espaciosPorId = new Map(espacios.map(espacio => [espacio.id, espacio]));

    return reservas
      .filter(reserva => reserva.estado === EstadoReserva.Confirmada)
      .filter(reserva => reserva.fecha > hoy || (reserva.fecha === hoy && reserva.horaFin > horaActual))
      .map(reserva => this.crearEvento(reserva, espaciosPorId.get(reserva.espacioId)))
      .filter((evento): evento is EventoInicio => evento !== null)
      .sort((a, b) => (a.fecha + a.horaInicio).localeCompare(b.fecha + b.horaInicio));
  }

  private crearEvento(reserva: Reserva, espacio?: Espacio): EventoInicio | null {
    if (!espacio) {
      return null;
    }

    return {
      titulo: reserva.proposito?.trim() || 'Actividad comunitaria en ' + espacio.nombre,
      fecha: reserva.fecha,
      horaInicio: reserva.horaInicio,
      horaFin: reserva.horaFin,
      espacioId: espacio.id,
      lugar: espacio.nombre + ' · ' + (espacio.direccion || espacio.distrito)
    };
  }

  private fechaLocal(fecha: Date): string {
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return anio + '-' + mes + '-' + dia;
  }
}


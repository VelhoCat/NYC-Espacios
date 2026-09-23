import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ReservaService } from '../../services/reserva.service';

@Component({
  selector: 'app-detalle-espacio',
  templateUrl: './detalle-espacio.component.html',
  styleUrls: ['./detalle-espacio.component.css'] //Integración Diego
})
export class DetalleEspacioComponent implements OnInit, OnDestroy {

  idEspacio: number = 0;

  espacio: any = null;

  mostrarReserva: boolean = false;

  fechaReserva: string = '';
  horaInicio: string = '';
  horaFin: string = '';
  asistentes: number = 1;
  proposito: string = '';

  // --- Notificación --- //integración Diego
  mensaje: string = '';
  tipoMensaje: 'exito' | 'error' | 'advertencia' = 'error';
  mostrarMensaje: boolean = false;
  private mensajeTimeout: any;

  mostrarFormularioReserva(): void {
    this.mostrarReserva = true;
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

  //método Diego
  solicitarReserva(): void {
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
    const duracion = horaFinNum - horaInicioNum;

    if (duracion > 4) {
      this.mostrarNotificacion('No se permite reservar más de 4 horas seguidas.', 'advertencia');
      return;
    }

    const resultado = this.reservaService.crearReserva({
      espacioId: this.espacio.id,
      nombreEspacio: this.espacio.nombre,
      fecha: this.fechaReserva,
      horaInicio: this.horaInicio,
      horaFin: this.horaFin,
      asistentes: this.asistentes,
      proposito: this.proposito,
      usuarioId: 'u1'   // provisorio hasta que exista login
    });

    if (resultado === 'DUPLICADO') {
      this.mostrarNotificacion('Ya solicitó el mismo horario de reserva.', 'advertencia');
    } else if (resultado === 'CHOQUE') {
      this.mostrarNotificacion('Ese horario ya está reservado. Elige otro.', 'error');
    } else if (resultado === 'DESCANSO') {
      this.mostrarNotificacion('Debes esperar al menos 4 horas después de que termine la reserva anterior de este espacio.', 'advertencia');
    } else {
      this.mostrarNotificacion('Solicitud enviada. Queda pendiente de aprobación.', 'exito');
      this.mostrarReserva = false;
    }
  }

  espacios = [
    {
      id: 1,
      nombre: 'Cancha Deportiva Riverside',
      tipo: 'Cancha Deportiva',
      ubicacion: '120 Riverside Dr, Manhattan',
      capacidad: 80,
      tarifa: 25,
      horario: '08:00 - 21:00',
      descripcion:
        'Cancha multifuncional al aire libre con vista al río Hudson, ideal para fútbol, básquet y eventos deportivos comunitarios.',
      servicios: [
        'Baños',
        'Estacionamiento',
        'Sonido'
      ],
      reglas: [
        'Reservar con 48 horas de anticipación.',
        'No se permite consumo de alcohol.',
        'Dejar el espacio limpio al terminar.'
      ]
    },

    {
      id: 2,
      nombre: 'Salón Comunitario Brooklyn Heights',
      tipo: 'Salón Comunitario',
      ubicacion: 'Brooklyn',
      capacidad: 120,
      tarifa: 40,
      horario: '09:00 - 22:00',
      descripcion:
        'Salón amplio y luminoso para reuniones, talleres y celebraciones comunitarias.',
      servicios: [
        'Baños',
        'Mesas',
        'Sillas'
      ],
      reglas: [
        'Respetar el horario reservado.',
        'No superar la capacidad máxima.',
        'Dejar el salón limpio.'
      ]
    },

    {
      id: 3,
      nombre: 'Plaza Cívica Queens',
      tipo: 'Plaza',
      ubicacion: 'Queens',
      capacidad: 500,
      tarifa: 0,
      horario: '07:00 - 22:00',
      descripcion:
        'Plaza pública abierta para ferias, mercados y actividades culturales.',
      servicios: [
        'Baños',
        'Áreas verdes'
      ],
      reglas: [
        'Mantener limpio el recinto.',
        'Respetar las áreas verdes.'
      ]
    },

    {
      id: 4,
      nombre: 'Centro Cultural Bronx',
      tipo: 'Centro Cultural',
      ubicacion: 'Bronx',
      capacidad: 150,
      tarifa: 30,
      horario: '09:00 - 21:00',
      descripcion:
        'Centro cultural con auditorio y salas para actividades artísticas y comunitarias.',
      servicios: [
        'Auditorio',
        'Baños',
        'Sonido'
      ],
      reglas: [
        'Respetar los horarios.',
        'No fumar dentro del recinto.'
      ]
    },

    {
      id: 5,
      nombre: 'Quincho Staten Island',
      tipo: 'Quincho',
      ubicacion: 'Staten Island',
      capacidad: 60,
      tarifa: 20,
      horario: '10:00 - 22:00',
      descripcion:
        'Quincho equipado para reuniones familiares y actividades comunitarias.',
      servicios: [
        'Parrilla',
        'Mesas',
        'Baños'
      ],
      reglas: [
        'Dejar el lugar limpio.',
        'No exceder la capacidad máxima.'
      ]
    }
  ];
  //Segundo parámetro Diego
  constructor(private route: ActivatedRoute, private reservaService: ReservaService) { }

  ngOnInit(): void {

    this.idEspacio = Number(
      this.route.snapshot.paramMap.get('id')
    );

    this.espacio = this.espacios.find(
      espacio => espacio.id === this.idEspacio
    );

  }

  ngOnDestroy(): void {
    if (this.mensajeTimeout) {
      clearTimeout(this.mensajeTimeout);
    }
  }

}
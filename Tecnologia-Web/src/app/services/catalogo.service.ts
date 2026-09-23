import { Injectable } from '@angular/core';

export interface EspacioCatalogo {
  id: number;
  nombre: string;
  tipo: string;
  ubicacion: string;     
  direccion?: string;
  capacidad: number;
  tarifa: number;
  horario: string;
  descripcion: string;
  servicios: string[];
  reglas: string[];
}

@Injectable({ providedIn: 'root' })
export class CatalogoService {

  private espacios: EspacioCatalogo[] = [
    {
      id: 1,
      nombre: 'Cancha Deportiva Riverside',
      tipo: 'Cancha Deportiva',
      ubicacion: 'Manhattan',
      direccion: '120 Riverside Dr, Manhattan',
      capacidad: 80,
      tarifa: 25,
      horario: '08:00 - 21:00',
      descripcion:
        'Cancha multifuncional al aire libre con vista al río Hudson, ideal para fútbol, básquet y eventos deportivos comunitarios.',
      servicios: ['Baños', 'Estacionamiento', 'Sonido'],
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
      servicios: ['Baños', 'Mesas', 'Sillas'],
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
      servicios: ['Baños', 'Áreas verdes'],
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
      servicios: ['Auditorio', 'Baños', 'Sonido'],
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
      servicios: ['Parrilla', 'Mesas', 'Baños'],
      reglas: [
        'Dejar el lugar limpio.',
        'No exceder la capacidad máxima.'
      ]
    }
  ];

  listar(): EspacioCatalogo[] {
    return this.espacios;
  }

  obtenerPorId(id: number): EspacioCatalogo | undefined {
    return this.espacios.find(e => e.id === id);
  }

  agregar(nuevo: Omit<EspacioCatalogo, 'id'>): EspacioCatalogo {
    const id = Math.max(0, ...this.espacios.map(e => e.id)) + 1;
    const espacio: EspacioCatalogo = { id, ...nuevo };
    this.espacios.push(espacio);
    return espacio;
  }
}
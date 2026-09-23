import { Component } from '@angular/core';

@Component({
  selector: 'app-catalogo',
  templateUrl: './catalogo.component.html',
  styleUrls: ['./catalogo.component.css']
})
export class CatalogoComponent {


  tipoSeleccionado: string = '';
  ubicacionSeleccionada: string = '';
  capacidadMinima: number = 0;
  espacios = [
    {
      id: 1,
      nombre: 'Cancha Deportiva Riverside',
      tipo: 'Cancha Deportiva',
      ubicacion: 'Manhattan',
      capacidad: 80,
      tarifa: 25,
      descripcion: 'Cancha multifuncional al aire libre con vista al río Hudson.'
    },
    {
      id: 2,
      nombre: 'Salón Comunitario Brooklyn Heights',
      tipo: 'Salón Comunitario',
      ubicacion: 'Brooklyn',
      capacidad: 120,
      tarifa: 40,
      descripcion: 'Salón amplio para reuniones, talleres y celebraciones comunitarias.'
    },
    {
      id: 3,
      nombre: 'Plaza Cívica Queens',
      tipo: 'Plaza',
      ubicacion: 'Queens',
      capacidad: 500,
      tarifa: 0,
      descripcion: 'Plaza pública para ferias, mercados y actividades culturales.'
    },
    {
      id: 4,
      nombre: 'Centro Cultural Bronx',
      tipo: 'Centro Cultural',
      ubicacion: 'Bronx',
      capacidad: 150,
      tarifa: 30,
      descripcion: 'Centro cultural con auditorio y espacios para actividades.'
    },
    {
      id: 5,
      nombre: 'Quincho Staten Island',
      tipo: 'Quincho',
      ubicacion: 'Staten Island',
      capacidad: 60,
      tarifa: 20,
      descripcion: 'Quincho para reuniones familiares y actividades comunitarias.'
    }
  ];
  get espaciosFiltrados() {

  return this.espacios.filter(espacio => {

    const cumpleTipo =
      this.tipoSeleccionado === '' ||
      espacio.tipo === this.tipoSeleccionado;

    const cumpleUbicacion =
      this.ubicacionSeleccionada === '' ||
      espacio.ubicacion === this.ubicacionSeleccionada;

    const cumpleCapacidad =
      espacio.capacidad >= this.capacidadMinima;

    return cumpleTipo &&
           cumpleUbicacion &&
           cumpleCapacidad;
  });
}
limpiarFiltros(): void {
  this.tipoSeleccionado = '';
  this.ubicacionSeleccionada = '';
  this.capacidadMinima = 0;
}
}

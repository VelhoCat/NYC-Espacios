import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';

import { DISTRITOS, Espacio } from '../../models/espacio.model';
import { ETIQUETA_TIPO_ESPACIO, TIPOS_ESPACIO } from '../../models/tipoespacio.enum';
import { TipoEspacio } from '../../models/tipoespacio.enum';
import { EspacioService } from '../../services/espacio.service';

@Component({
  selector: 'app-catalogo',
  templateUrl: './catalogo.component.html',
  styleUrls: ['./catalogo.component.css']
})
export class CatalogoComponent implements OnInit, OnDestroy {

  espacios: Espacio[] = [];

  tipoSeleccionado: '' | TipoEspacio = '';
  distritoSeleccionado: string = '';
  capacidadMinima: number = 0;

  readonly tipos = TIPOS_ESPACIO;
  readonly distritos = DISTRITOS;
  readonly etiquetaTipo = ETIQUETA_TIPO_ESPACIO;

  private sub?: Subscription;

  constructor(private espacioService: EspacioService) { }

  ngOnInit(): void {
    this.sub = this.espacioService.listar().subscribe(espacios => {
      this.espacios = espacios.filter(espacio => espacio.habilitado !== false);
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get espaciosFiltrados(): Espacio[] {
    return this.espacios.filter(espacio => {

      const cumpleTipo =
        this.tipoSeleccionado === '' ||
        espacio.tipo === this.tipoSeleccionado;

      const cumpleDistrito =
        this.distritoSeleccionado === '' ||
        espacio.distrito === this.distritoSeleccionado;

      const cumpleCapacidad =
        espacio.capacidad >= this.capacidadMinima;

      return cumpleTipo && cumpleDistrito && cumpleCapacidad;
    });
  }

  limpiarFiltros(): void {
    this.tipoSeleccionado = '';
    this.distritoSeleccionado = '';
    this.capacidadMinima = 0;
  }
}

import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';

import { CONFIG_ESTADO } from '../../models/estado-reserva';
import { Reserva } from '../../models/reserva';
import { CicloReservaService, USUARIO_DEMO_ID } from '../../services/ciclo-reserva.service';
import { PoliticaReservaService } from '../../services/politica-reserva.service';

@Component({
  selector: 'app-detalle-reserva',
  templateUrl: './detalle-reserva.component.html',
  styleUrls: ['./detalle-reserva.component.css']
})
export class DetalleReservaComponent implements OnInit, OnDestroy {

  reserva: Reserva | null = null;
  cargando = true;
  readonly configEstado = CONFIG_ESTADO;
  private sub?: Subscription;

  constructor(
    private ruta: ActivatedRoute,
    private cicloReserva: CicloReservaService,
    private politica: PoliticaReservaService
  ) {}

  ngOnInit(): void {
    const id = this.ruta.snapshot.paramMap.get('id');
    if (!id) {
      this.cargando = false;
      return;
    }

    this.sub = this.cicloReserva.obtenerPropia(id, USUARIO_DEMO_ID)
      .subscribe(reserva => {
        this.reserva = reserva ?? null;
        this.cargando = false;
      });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get sePuedeModificar(): boolean {
    return this.reserva
      ? this.politica.evaluarModificacion(this.reserva).permitida
      : false;
  }

  get motivoBloqueo(): string | undefined {
    return this.reserva
      ? this.politica.evaluarModificacion(this.reserva).motivo
      : undefined;
  }
}

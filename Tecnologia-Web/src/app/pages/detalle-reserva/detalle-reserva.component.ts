import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription } from 'rxjs';

import { CONFIG_ESTADO } from '../../models/estado-reserva';
import { Reserva } from '../../models/reserva';
<<<<<<< Updated upstream
import { CicloReservaService } from '../../services/ciclo-reserva.service';
import { AuthService } from '../../services/auth.service';
=======
import { AuthService } from '../../services/auth.service';
import { CicloReservaService } from '../../services/ciclo-reserva.service';
>>>>>>> Stashed changes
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
    private politica: PoliticaReservaService,
    private auth: AuthService
  ) {}

  ngOnInit(): void {
    const id = this.ruta.snapshot.paramMap.get('id');
    if (!id) {
      this.cargando = false;
      return;
    }

    const usuario = this.auth.getUsuarioActual();
<<<<<<< Updated upstream
    if (!usuario) { this.cargando = false; return; }
=======
    if (!usuario) {
      this.cargando = false;
      return;
    }
>>>>>>> Stashed changes
    this.sub = this.cicloReserva.obtenerPropia(id, usuario.id)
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

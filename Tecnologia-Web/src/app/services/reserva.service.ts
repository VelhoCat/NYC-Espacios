import { Injectable } from '@angular/core';
import { Reserva } from '../models/reserva';

@Injectable({
  providedIn: 'root'
})
export class ReservaService {

  private readonly LLAVE = 'reservas';

  constructor() { }

  getReservas(): Reserva[] {
    const texto = localStorage.getItem(this.LLAVE);

    if (texto === null) {
      return [];   // nunca se ha guardado nada: no hay reservas
    }

    return JSON.parse(texto);   // texto -> arreglo de objetos Reserva
  }

  private guardarReservas(reservas: Reserva[]): void {
    const texto = JSON.stringify(reservas);   // arreglo -> texto
    localStorage.setItem(this.LLAVE, texto);
  }
}
import { Injectable } from '@angular/core';
import { Reserva } from '../models/reserva';
import { CrearReservaDto } from '../models/crear-reserva-dto';
import { EstadoReserva } from '../models/estado-reserva';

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

crearReserva(dto: CrearReservaDto): Reserva {

  // 1. traer lo que ya existe
  const reservas = this.getReservas();

  // 2. construir la reserva completa: lo del usuario (...dto) + lo del motor
  const nueva: Reserva = {
    ...dto,
    id: Date.now().toString(),
    estado: EstadoReserva.Pendiente,
    fechaCreacion: new Date().toISOString()
  };

  // 3. agregarla al arreglo
  reservas.push(nueva);

  // 4. guardar todo
  this.guardarReservas(reservas);

  // 5. devolver la creada (cumpliendo la promesa del ": Reserva")
  return nueva;
  }
  private guardarReservas(reservas: Reserva[]): void {
  const texto = JSON.stringify(reservas);   // arreglo -> texto
  localStorage.setItem(this.LLAVE, texto);
}
}
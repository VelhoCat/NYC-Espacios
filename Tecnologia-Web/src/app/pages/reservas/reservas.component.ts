import { Component } from '@angular/core';
import { ReservaService } from '../../services/reserva.service';
@Component({
  selector: 'app-reservas',
  templateUrl: './reservas.component.html',
  styleUrls: ['./reservas.component.css']
})
export class ReservasComponent {
  constructor(private reservaService: ReservaService) { }
  ngOnInit(): void {
  console.log(this.reservaService.getReservas());
  }
  
}

import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { HorarioSemanaComponent } from './components/horario-semana/horario-semana.component';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';

import { NavbarComponent } from './components/navbar/navbar.component';
import { CatalogoComponent } from './pages/catalogo/catalogo.component';
import { InicioComponent } from './pages/inicio/inicio.component';
import { ReservasComponent } from './pages/reservas/reservas.component';
import { AdminComponent } from './pages/admin/admin.component';
import { LoginComponent } from './pages/login/login.component';
import { DetalleEspacioComponent } from './pages/detalle-espacio/detalle-espacio.component';
import { DetalleReservaComponent } from './pages/detalle-reserva/detalle-reserva.component';
import { EditarReservaComponent } from './pages/editar-reserva/editar-reserva.component';
import { ReportesComponent } from './pages/reportes/reportes.component';
import { PerfilComponent } from './pages/perfil/perfil.component';

@NgModule({
  declarations: [
    AppComponent,
    NavbarComponent,
    InicioComponent,
    CatalogoComponent,
    ReservasComponent,
    AdminComponent,
    LoginComponent,
    DetalleEspacioComponent,
    DetalleReservaComponent,
    EditarReservaComponent,
    ReportesComponent,
    PerfilComponent
  ],

  imports: [
    BrowserModule,
    AppRoutingModule,
    FormsModule,
    HorarioSemanaComponent
  ],

  providers: [],
  bootstrap: [AppComponent]
})
export class AppModule { }

import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { CatalogoComponent } from './pages/catalogo/catalogo.component';
import { ReservasComponent } from './pages/reservas/reservas.component';
import { AdminComponent } from './pages/admin/admin.component';
import { LoginComponent } from './pages/login/login.component';
import { DetalleReservaComponent } from './pages/detalle-reserva/detalle-reserva.component';
import { EditarReservaComponent } from './pages/editar-reserva/editar-reserva.component';

@NgModule({
  declarations: [
    AppComponent,
    CatalogoComponent,
    ReservasComponent,
    AdminComponent,
    LoginComponent,
    DetalleReservaComponent,
    EditarReservaComponent
  ],
  imports: [
    BrowserModule,
    FormsModule,
    AppRoutingModule
  ],
  providers: [],
  bootstrap: [AppComponent]
})
export class AppModule { }

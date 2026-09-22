import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LoginComponent } from './pages/login/login.component';
import { CatalogoComponent } from './pages/catalogo/catalogo.component';
import { ReservasComponent } from './pages/reservas/reservas.component';
import { AdminComponent } from './pages/admin/admin.component';
import { DetalleReservaComponent } from './pages/detalle-reserva/detalle-reserva.component';
import { EditarReservaComponent } from './pages/editar-reserva/editar-reserva.component';

const routes: Routes = [
  {path: '', component: LoginComponent},
  {path: 'catalogo', component: CatalogoComponent},
  {path: 'reservas', component: ReservasComponent},
  {path: 'reservas/:id/editar', component: EditarReservaComponent},
  {path: 'reservas/:id', component: DetalleReservaComponent},
  {path: 'admin', component: AdminComponent}
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }

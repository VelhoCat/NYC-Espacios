import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LoginComponent } from './pages/login/login.component';
import { ReservasComponent } from './pages/reservas/reservas.component';
import { AdminComponent } from './pages/admin/admin.component';
import { DetalleEspacioComponent } from './pages/detalle-espacio/detalle-espacio.component';
import { CrearEspacioComponent } from './pages/admin/crear-espacio/crear-espacio.component';
import { GestionEspaciosComponent } from './pages/admin/gestion-espacios/gestion-espacios.component';
import { DetalleReservaComponent } from './pages/detalle-reserva/detalle-reserva.component';
import { EditarReservaComponent } from './pages/editar-reserva/editar-reserva.component';
import { ReportesComponent } from './pages/reportes/reportes.component';
import { AuthGuard } from './guards/auth.guard';
import { AdminGuard } from './guards/admin.guard';
import { PublicoGuard } from './guards/publico.guard';

const routes: Routes = [
  { path: '', component: LoginComponent, canActivate: [PublicoGuard] },
  // El antiguo catálogo vive ahora dentro de Espacios Públicos
  { path: 'catalogo', redirectTo: 'espacios' },
  { path: 'espacio/:id', component: DetalleEspacioComponent, canActivate: [AuthGuard] },
  { path: 'reservas', component: ReservasComponent, canActivate: [AuthGuard] },
  { path: 'reservas/:id/editar', component: EditarReservaComponent, canActivate: [AuthGuard] },
  { path: 'reservas/:id', component: DetalleReservaComponent, canActivate: [AuthGuard] },
  { path: 'admin', component: AdminComponent, canActivate: [AuthGuard, AdminGuard] },
  { path: 'admin/crear-espacio', component: CrearEspacioComponent, canActivate: [AuthGuard, AdminGuard] },
  { path: 'admin/crear-espacio/:id', component: CrearEspacioComponent, canActivate: [AuthGuard, AdminGuard] },
  { path: 'admin/espacios', component: GestionEspaciosComponent, canActivate: [AuthGuard, AdminGuard] },
  { path: 'admin/reportes', component: ReportesComponent, canActivate: [AuthGuard, AdminGuard] }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }

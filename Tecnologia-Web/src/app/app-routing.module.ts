import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LoginComponent } from './pages/login/login.component';
import { HomeComponent } from './pages/home/home.component';
import { ServicesComponent } from './pages/services/services.component';
import { ReservationsComponent } from './pages/reservations/reservations.component';
import { MyReportsComponent } from './pages/my-reports/my-reports.component';
import { AdminComponent } from './pages/admin/admin.component';
import { SpaceDetailComponent } from './pages/space-detail/space-detail.component';
import { SpaceFormComponent } from './pages/admin/space-form/space-form.component';
import { SpaceManagementComponent } from './pages/admin/space-management/space-management.component';
import { ReservationDetailComponent } from './pages/reservation-detail/reservation-detail.component';
import { EditReservationComponent } from './pages/edit-reservation/edit-reservation.component';
import { ReportsComponent } from './pages/reports/reports.component';
import { ProfileComponent } from './pages/profile/profile.component';
import { AuthGuard } from './guards/auth.guard';
import { AdminGuard } from './guards/admin.guard';
import { PublicGuard } from './guards/public.guard';
import { CitizenGuard } from './guards/citizen.guard';

const routes: Routes = [
  { path: '', component: LoginComponent, canActivate: [PublicGuard] },
  // Portada del portal: después del login todos llegan a Servicios
  { path: 'servicios', component: ServicesComponent, canActivate: [AuthGuard] },
  // Apartado Espacios Públicos: catálogo, reserva en línea y eventos (solo ciudadanos)
  { path: 'inicio', component: HomeComponent, canActivate: [AuthGuard, CitizenGuard] },
  { path: 'espacios', redirectTo: 'inicio', pathMatch: 'full' },
  { path: 'catalogo', redirectTo: 'inicio', pathMatch: 'full' },
  { path: 'espacio/:id', component: SpaceDetailComponent, canActivate: [AuthGuard, CitizenGuard] },
  { path: 'reservas', component: ReservationsComponent, canActivate: [AuthGuard, CitizenGuard] },
  { path: 'reportes', component: MyReportsComponent, canActivate: [AuthGuard, CitizenGuard] },
  { path: 'reservas/:id/editar', component: EditReservationComponent, canActivate: [AuthGuard, CitizenGuard] },
  { path: 'reservas/:id', component: ReservationDetailComponent, canActivate: [AuthGuard, CitizenGuard] },
  { path: 'perfil', component: ProfileComponent, canActivate: [AuthGuard] },
  { path: 'admin', component: AdminComponent, canActivate: [AuthGuard, AdminGuard] },
  { path: 'admin/crear-espacio', component: SpaceFormComponent, canActivate: [AuthGuard, AdminGuard] },
  { path: 'admin/crear-espacio/:id', component: SpaceFormComponent, canActivate: [AuthGuard, AdminGuard] },
  { path: 'admin/espacios', component: SpaceManagementComponent, canActivate: [AuthGuard, AdminGuard] },
  { path: 'admin/reportes', component: ReportsComponent, canActivate: [AuthGuard, AdminGuard] },
  // Cualquier ruta desconocida vuelve a la portada (y AuthGuard manda al login si no hay sesión)
  { path: '**', redirectTo: 'servicios' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes, {
    anchorScrolling: 'enabled',
    // Cada página nueva parte arriba (antes Mis reservas se abría a mitad de página)
    scrollPositionRestoration: 'enabled',
    // Deja espacio para la barra fija al bajar a un ancla (#espacios-publicos)
    scrollOffset: [0, 64]
  })],
  exports: [RouterModule]
})
export class AppRoutingModule { }

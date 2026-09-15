import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LoginComponent } from './pages/login/login.component';
import { CatalogoComponent } from './pages/catalogo/catalogo.component';
import { ReservasComponent } from './pages/reservas/reservas.component';
import { AdminComponent } from './pages/admin/admin.component';
import { DetalleEspacioComponent } from './pages/detalle-espacio/detalle-espacio.component';

const routes: Routes = [
  { path: '', component: LoginComponent },
  { path: 'catalogo', component: CatalogoComponent },
  { path: 'reservas', component: ReservasComponent },
  { path: 'admin', component: AdminComponent },
  { path: 'espacio/:id', component: DetalleEspacioComponent }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }

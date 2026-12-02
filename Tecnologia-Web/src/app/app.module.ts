import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { WeeklyScheduleComponent } from './components/weekly-schedule/weekly-schedule.component';
import { SpacesSubnavComponent } from './components/spaces-subnav/spaces-subnav.component';
import { SpaceCardComponent } from './components/space-card/space-card.component';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';

import { NavbarComponent } from './components/navbar/navbar.component';
import { MyReportsComponent } from './pages/my-reports/my-reports.component';
import { HomeComponent } from './pages/home/home.component';
import { ServicesComponent } from './pages/services/services.component';
import { ReservationsComponent } from './pages/reservations/reservations.component';
import { AdminComponent } from './pages/admin/admin.component';
import { LoginComponent } from './pages/login/login.component';
import { SpaceDetailComponent } from './pages/space-detail/space-detail.component';
import { ReservationDetailComponent } from './pages/reservation-detail/reservation-detail.component';
import { EditReservationComponent } from './pages/edit-reservation/edit-reservation.component';
import { ReportsComponent } from './pages/reports/reports.component';
import { ProfileComponent } from './pages/profile/profile.component';

@NgModule({
  declarations: [
    AppComponent,
    NavbarComponent,
    ServicesComponent,
    HomeComponent,
    MyReportsComponent,
    ReservationsComponent,
    AdminComponent,
    LoginComponent,
    SpaceDetailComponent,
    ReservationDetailComponent,
    EditReservationComponent,
    ReportsComponent,
    ProfileComponent
  ],

  imports: [
    BrowserModule,
    AppRoutingModule,
    FormsModule,
    WeeklyScheduleComponent,
    SpaceCardComponent,
    SpacesSubnavComponent
  ],

  providers: [],
  bootstrap: [AppComponent]
})
export class AppModule { }

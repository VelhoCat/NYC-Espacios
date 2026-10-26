import { Component, OnInit } from '@angular/core';
import { User } from '../../models/user';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']
})
export class ProfileComponent implements OnInit {
  user: User | null = null;
  name = '';
  newPassword = '';
  message = '';
  error = '';

  get nameInitials(): string {
    return this.name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(name => name.charAt(0))
      .join('')
      .toUpperCase() || 'U';
  }

  constructor(public auth: AuthService) {}

  ngOnInit(): void {
    this.user = this.auth.getCurrentUser();
    if (!this.user) {
      return;
    }
    this.name = this.user.name;
  }

  saveProfile(): void {
    this.message = '';
    this.error = '';
    if (!this.user || !this.name.trim()) {
      this.error = 'Ingresa un nombre para guardar los cambios.';
      return;
    }

    try {
      const updated = this.auth.updateProfile(this.name, this.newPassword);
      if (!updated) {
        this.error = 'No se pudo actualizar el perfil.';
        return;
      }
      this.user = updated;
      this.name = updated.name;
      this.newPassword = '';
      this.message = 'Tus datos se actualizaron correctamente.';
    } catch (error) {
      this.error = error instanceof Error
        ? `No se pudo guardar el perfil: ${error.message}`
        : 'No se pudo guardar el perfil.';
    }
  }

}

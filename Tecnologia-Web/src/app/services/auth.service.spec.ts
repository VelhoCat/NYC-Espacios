import { StorageService } from './storage.service';
import { AuthService } from './auth.service';

describe('AuthService - registro ciudadano', () => {
  beforeEach(() => {
    localStorage.removeItem('registeredCitizens');
    localStorage.removeItem('currentUser');
    localStorage.removeItem('userNames');
  });

  afterEach(() => {
    localStorage.removeItem('registeredCitizens');
    localStorage.removeItem('currentUser');
    localStorage.removeItem('userNames');
  });

  it('registra solo ciudadanos y permite ingresar tras recargar el servicio', () => {
    const auth = new AuthService(new StorageService());
    const created = auth.registerCitizen(' María Vecina ', ' MARIA@EJEMPLO.COM ', 'clave-segura');

    expect(created.role).toBe('Ciudadano');
    expect(created.email).toBe('maria@ejemplo.com');
    const newService = new AuthService(new StorageService());
    expect(newService.login('maria@ejemplo.com', 'clave-segura')?.id).toBe(created.id);
    expect(newService.isAdmin()).toBeFalse();
  });

  it('rechaza correos repetidos, incluso si pertenecen a la cuenta administradora', () => {
    const auth = new AuthService(new StorageService());
    auth.registerCitizen('María', 'maria@ejemplo.com', 'clave-segura');

    expect(() => auth.registerCitizen('Otra', 'MARIA@EJEMPLO.COM', 'otra-clave'))
      .toThrowError('Ya existe una cuenta con ese correo.');
    expect(() => auth.registerCitizen('Otra', 'ADMIN@NYC.GOV', 'otra-clave'))
      .toThrowError('Ya existe una cuenta con ese correo.');
  });

  it('conserva los cambios de perfil de una cuenta registrada', () => {
    const auth = new AuthService(new StorageService());
    auth.registerCitizen('María', 'maria@ejemplo.com', 'clave-segura');
    auth.login('maria@ejemplo.com', 'clave-segura');
    auth.updateProfile('María Actualizada', 'nueva-clave');

    const newService = new AuthService(new StorageService());
    expect(newService.login('maria@ejemplo.com', 'nueva-clave')?.name)
      .toBe('María Actualizada');
  });
});

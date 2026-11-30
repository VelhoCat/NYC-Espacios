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
    localStorage.removeItem('pendingRegistrations');
  });

  it('registra solo ciudadanos y permite ingresar tras recargar el servicio', () => {
    const auth = new AuthService(new StorageService());
    const created = auth.registerCitizen(' María Vecina ', ' MARIA@EJEMPLO.COM ', 'clave-segura1');

    expect(created.role).toBe('Ciudadano');
    expect(created.email).toBe('maria@ejemplo.com');
    const newService = new AuthService(new StorageService());
    expect(newService.login('maria@ejemplo.com', 'clave-segura1')?.id).toBe(created.id);
    expect(newService.isAdmin()).toBeFalse();
  });

  it('rechaza correos repetidos, incluso si pertenecen a la cuenta administradora', () => {
    const auth = new AuthService(new StorageService());
    auth.registerCitizen('María', 'maria@ejemplo.com', 'clave-segura1');

    expect(() => auth.registerCitizen('Otra', 'MARIA@EJEMPLO.COM', 'otra-clave1'))
      .toThrowError('Ya existe una cuenta con ese correo.');
    expect(() => auth.registerCitizen('Otra', 'ADMIN@NYC.GOV', 'otra-clave1'))
      .toThrowError('Ya existe una cuenta con ese correo.');
  });

  it('conserva los cambios de perfil de una cuenta registrada', () => {
    const auth = new AuthService(new StorageService());
    auth.registerCitizen('María', 'maria@ejemplo.com', 'clave-segura1');
    auth.login('maria@ejemplo.com', 'clave-segura1');
    auth.updateProfile('María Actualizada', 'nueva-clave1');

    const newService = new AuthService(new StorageService());
    expect(newService.login('maria@ejemplo.com', 'nueva-clave1')?.name)
      .toBe('María Actualizada');
  });

  it('verifica el correo con un código antes de crear la cuenta', () => {
    const auth = new AuthService(new StorageService());
    const challenge = auth.startRegistration('Pedro Vecino', 'pedro@gmail.com', 'clave-segura1');

    // Aún no existe la cuenta: no puede iniciar sesión
    expect(auth.login('pedro@gmail.com', 'clave-segura1')).toBeNull();
    expect(() => auth.confirmRegistration('pedro@gmail.com', '000000'))
      .toThrowError(/Código incorrecto/);

    const user = auth.confirmRegistration('pedro@gmail.com', challenge.code);
    expect(user.email).toBe('pedro@gmail.com');
    expect(auth.login('pedro@gmail.com', 'clave-segura1')?.id).toBe(user.id);
  });

  it('rechaza correos mal escritos, temporales y contraseñas débiles', () => {
    const auth = new AuthService(new StorageService());
    expect(auth.emailProblem('pedro@gmial.com')).toContain('gmail.com');
    expect(auth.emailProblem('pedro@mailinator.com')).toContain('temporales');
    expect(auth.emailProblem('pedro@@gmail')).not.toBeNull();
    expect(auth.emailProblem('pedro.vecino@gmail.com')).toBeNull();
    expect(auth.passwordProblem('solo-letras')).toContain('letras y números');
  });
});

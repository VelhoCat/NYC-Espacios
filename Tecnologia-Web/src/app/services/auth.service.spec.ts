import { AlmacenamientoService } from './almacenamiento.service';
import { AuthService } from './auth.service';

describe('AuthService - registro ciudadano', () => {
  beforeEach(() => {
    localStorage.removeItem('usuariosCiudadanos');
    localStorage.removeItem('usuarioActual');
    localStorage.removeItem('nombresUsuarios');
  });

  afterEach(() => {
    localStorage.removeItem('usuariosCiudadanos');
    localStorage.removeItem('usuarioActual');
    localStorage.removeItem('nombresUsuarios');
  });

  it('registra solo ciudadanos y permite ingresar tras recargar el servicio', () => {
    const auth = new AuthService(new AlmacenamientoService());
    const creado = auth.registrarCiudadano(' María Vecina ', ' MARIA@EJEMPLO.COM ', 'clave-segura');

    expect(creado.rol).toBe('Ciudadano');
    expect(creado.correo).toBe('maria@ejemplo.com');
    const nuevoServicio = new AuthService(new AlmacenamientoService());
    expect(nuevoServicio.login('maria@ejemplo.com', 'clave-segura')?.id).toBe(creado.id);
    expect(nuevoServicio.esAdmin()).toBeFalse();
  });

  it('rechaza correos repetidos, incluso si pertenecen a la cuenta administradora', () => {
    const auth = new AuthService(new AlmacenamientoService());
    auth.registrarCiudadano('María', 'maria@ejemplo.com', 'clave-segura');

    expect(() => auth.registrarCiudadano('Otra', 'MARIA@EJEMPLO.COM', 'otra-clave'))
      .toThrowError('Ya existe una cuenta con ese correo.');
    expect(() => auth.registrarCiudadano('Otra', 'ADMIN@NYC.GOV', 'otra-clave'))
      .toThrowError('Ya existe una cuenta con ese correo.');
  });

  it('conserva los cambios de perfil de una cuenta registrada', () => {
    const auth = new AuthService(new AlmacenamientoService());
    auth.registrarCiudadano('María', 'maria@ejemplo.com', 'clave-segura');
    auth.login('maria@ejemplo.com', 'clave-segura');
    auth.actualizarPerfil('María Actualizada', 'nueva-clave');

    const nuevoServicio = new AuthService(new AlmacenamientoService());
    expect(nuevoServicio.login('maria@ejemplo.com', 'nueva-clave')?.nombre)
      .toBe('María Actualizada');
  });
});

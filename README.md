# NYC Espacios — Sistema de Reservas de Espacios Públicos

Aplicación web desarrollada en Angular para simular la gestión y reserva de espacios públicos de la Municipalidad de Nueva York.

El sistema permite centralizar la información de distintos recintos —como canchas deportivas, salones comunitarios, plazas, centros culturales, quinchos y salas de reuniones— para que ciudadanos y administradores trabajen sobre una misma fuente de datos.

## Objetivo del proyecto

El objetivo principal es facilitar la consulta, administración y reserva de espacios públicos, evitando problemas como información duplicada, reservas superpuestas y datos desactualizados entre pantallas.

El proyecto busca que:

- Los ciudadanos puedan consultar el catálogo de espacios, aplicar filtros, revisar información y solicitar reservas.
- Los administradores puedan gestionar espacios y revisar solicitudes de reserva.
- Las distintas pantallas trabajen con servicios compartidos y datos sincronizados.

## Tecnologías utilizadas

- Angular
- TypeScript
- HTML5
- CSS3
- RxJS
- Angular Router
- LocalStorage para persistencia simulada
- Git y GitHub para versionado y trabajo colaborativo

## Requisitos

Para ejecutar el proyecto se necesita:

- Node.js
- npm
- Angular CLI, o utilizar Angular mediante `npx`
- Un navegador web moderno

## Instalación y ejecución

Clonar el repositorio:

```bash
git clone https://github.com/VelhoCat/NYC-Espacios.git
```

Entrar a la carpeta del proyecto Angular:

```bash
cd NYC-Espacios/Tecnologia-Web
```

Instalar las dependencias:

```bash
npm install
```

Iniciar el servidor de desarrollo:

```bash
ng serve
```

Si Angular CLI no está instalado globalmente, también se puede utilizar:

```bash
npx ng serve
```

Luego abrir en el navegador:

```text
http://localhost:4200
```

## Comandos útiles

| Comando | Descripción |
|---|---|
| `npm install` | Instala las dependencias del proyecto |
| `ng serve` | Inicia el servidor de desarrollo |
| `ng build` | Genera una compilación del proyecto |
| `ng test` | Ejecuta las pruebas unitarias configuradas |
| `git status` | Muestra el estado actual del repositorio |
| `git pull` | Descarga e integra los cambios de la rama remota |
| `git push` | Sube los commits locales al repositorio remoto |

## Estructura principal del proyecto

```text
NYC-Espacios/
└── Tecnologia-Web/
    ├── src/
    │   ├── app/
    │   │   ├── components/
    │   │   │   ├── horario-semana/
    │   │   │   ├── navbar/
    │   │   ├── guards/          # Protección de rutas según autenticación/rol
    │   │   ├── models/          # Interfaces, enums y modelos de datos
    │   │   │   ├── formularios/
    │   │   ├── pages/           # Pantallas principales de la aplicación
    │   │   │   ├── admin/
    │   │   │   ├── catalogo/
    │   │   │   ├── detalle-espacio/
    │   │   │   ├── detalle-reserva/
    │   │   │   ├── editar-reserva/
    │   │   │   ├── login/
    │   │   │   └── reservas/
    │   │   │   └── reportes/
    │   │   ├── services/        # Lógica compartida y acceso a los datos
    │   │   ├── app-routing.module.ts
    │   │   └── app.module.ts
    │   ├── assets/
    │   └── styles.css
    ├── angular.json
    ├── package.json
    └── tsconfig.json
```

## Arquitectura

La aplicación sigue una separación por responsabilidades:

- **Pages / Components:** representan las pantallas y manejan la interacción con el usuario.
- **Services:** concentran la lógica de negocio y el acceso a los datos.
- **Models:** definen las estructuras de datos utilizadas por la aplicación.
- **Guards:** controlan el acceso a rutas según autenticación y rol.
- **LocalStorage:** simula la persistencia de información sin utilizar un backend externo.

Los componentes no mantienen copias independientes de la información principal. En su lugar, consultan servicios compartidos mediante `Observable`.

### Flujo general de datos

```mermaid
flowchart LR
    A[Componentes / Pages] --> B[Services]
    B --> C[BehaviorSubject / Observable]
    B --> D[LocalStorage]
    C --> A
```

Cuando un servicio modifica información, actualiza el almacenamiento y emite el nuevo estado. Las pantallas suscritas reciben ese cambio y pueden actualizarse sin mantener listas duplicadas.

## Servicios principales

### EspacioService

`EspacioService` actúa como fuente principal para los espacios públicos.

Entre sus responsabilidades se encuentran:

- Listar espacios.
- Obtener un espacio por su identificador.
- Filtrar espacios.
- Crear y eliminar espacios.
- Mantener sincronizada la información mediante RxJS.

Esto permite que el catálogo, la administración y la ficha de detalle trabajen con los mismos datos.

### AuthService

Gestiona la sesión simulada del usuario y permite distinguir entre los roles definidos en el sistema, por ejemplo ciudadano y administrador.

Los guards utilizan esta información para proteger determinadas rutas.

### CicloReservaService

Centraliza el flujo de creación y actualización de reservas. Su objetivo es evitar que distintos servicios modifiquen de forma independiente la misma información.

El flujo esperado es:

```text
Formulario de reserva
        ↓
CicloReservaService
        ↓
Validaciones
        ↓
LocalStorage
        ↓
BehaviorSubject
        ↓
Pantallas suscritas actualizadas
```

## Funcionalidades principales

### Catálogo de espacios

- Obtiene los espacios desde `EspacioService`.
- Filtra por tipo de espacio.
- Filtra por distrito.
- Filtra por capacidad mínima.
- Permite acceder a la ficha de cada espacio.

### Gestión de espacios

El área administrativa permite registrar información como:

- Nombre.
- Tipo.
- Distrito.
- Dirección.
- Capacidad.
- Tarifa por hora.
- Horario de apertura y cierre.
- Servicios.
- Descripción y reglas de uso.

### Autenticación y roles

El proyecto incorpora autenticación simulada y protección de rutas para diferenciar las acciones disponibles para ciudadanos y administradores.

### Reservas

El sistema integra un flujo de reservas con validaciones de negocio. Parte de esta funcionalidad continúa siendo refinada durante el desarrollo del proyecto.

## Decisiones técnicas

### Fuente única de datos

Se decidió evitar arreglos de espacios escritos manualmente en distintos componentes. Los datos se obtienen desde servicios compartidos para reducir inconsistencias.

### Uso de Observable y BehaviorSubject

Los servicios utilizan RxJS para emitir cambios de estado. De esta forma, varios componentes pueden reaccionar cuando se crea, elimina o modifica información.

### Persistencia con LocalStorage

En esta etapa del proyecto se utiliza `localStorage` como persistencia simulada. Esto permite desarrollar y probar la lógica del sistema sin depender todavía de un backend o una base de datos externa.

### Separación de responsabilidades

La lógica de negocio se mantiene principalmente en los servicios, mientras que los componentes se enfocan en presentar datos y responder a las acciones del usuario.

## Flujo de trabajo con Git

El equipo trabaja utilizando ramas por funcionalidad.

Ejemplo:

```text
main
 ├── feature/catalogo-servicio
 ├── feature/auth-guards
 ├── feature/motor-unificado
 └── otras ramas de funcionalidades
```

Flujo utilizado:

```bash
git switch main
git pull
git checkout -b feature/nombre-funcionalidad
```

Después de desarrollar y probar:

```bash
git add .
git commit -m "feat: descripcion del cambio"
git push -u origin feature/nombre-funcionalidad
```

Finalmente se crea un **Pull Request hacia `main`**, que debe ser revisado antes de integrar los cambios.

## Estado del proyecto

El proyecto se encuentra en desarrollo incremental. Actualmente se ha trabajado en:

- Catálogo conectado a servicios compartidos.
- Filtros de espacios.
- Administración de espacios.
- Autenticación y guards de rutas.
- Ficha de detalle conectada a los datos del sistema.
- Integración y validación del flujo de reservas.

## Equipo

Proyecto desarrollado para la asignatura de Tecnología / Taller de Aplicaciones Web.

Integrantes:

- Adiel Espinoza
- Sergio Rabanal
- Brandon Quispe
- Diego Pizarro
- Benjamín Tamarín
- Edynson Tola
- Ayleen Humire

## Nota

Este proyecto tiene fines académicos. La Municipalidad de Nueva York se utiliza como contexto simulado para el desarrollo del sistema.

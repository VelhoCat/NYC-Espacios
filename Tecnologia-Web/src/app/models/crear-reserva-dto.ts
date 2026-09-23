export interface CrearReservaDto {
  espacioId: number;
  nombreEspacio: string;
  fecha: string;        // ej: '2026-09-25'
  horaInicio: string;   // ej: '09:00'
  horaFin: string;      // ej: '11:00'
  asistentes: number;
  proposito?: string;
  usuarioId: string;
}
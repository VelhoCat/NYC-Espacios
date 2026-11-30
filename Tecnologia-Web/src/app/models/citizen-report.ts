export type CitizenReportStatus = 'pending' | 'accepted' | 'rejected';

export interface CitizenReport {
  id: string;
  reservationId: string;
  userId: string;
  userName: string;
  userEmail: string;
  spaceName: string;
  reservationDate: string;
  subject: string;
  description: string;
  createdAt: string;
  status: CitizenReportStatus;
  resolvedAt?: string;
  resolutionDetail?: string;
  /** El ciudadano lo quitó de "Mis reportes" (administración lo sigue viendo). */
  hiddenForUser?: boolean;
}

/** Días que un reporte resuelto sigue visible en "Mis reportes" antes de ocultarse solo. */
export const REPORT_RETENTION_DAYS = 30;

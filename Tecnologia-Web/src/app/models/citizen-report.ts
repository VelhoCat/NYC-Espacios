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
}

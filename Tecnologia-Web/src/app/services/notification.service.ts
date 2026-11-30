import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, map } from 'rxjs';

import { ADMIN_RECIPIENT, AppNotification } from '../models/app-notification';

const NOTIFICATIONS_KEY = 'notifications';
/** Se guardan como máximo estos avisos por destinatario (los más antiguos se descartan). */
const MAX_PER_RECIPIENT = 30;

export interface NewNotification {
  recipient: string;
  title: string;
  message: string;
  link?: string;
  queryParams?: Record<string, string>;
}

/**
 * Avisos dentro del portal (no hay backend: se guardan en localStorage).
 * Los servicios de reservas y reportes los generan cuando algo le pasa a la reserva
 * o al reporte de un ciudadano; el navbar los muestra en la campana.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly notifications$ = new BehaviorSubject<AppNotification[]>(this.read());

  /** Todos los avisos (el navbar filtra los del usuario conectado, que puede cambiar). */
  all(): Observable<AppNotification[]> {
    return this.notifications$.asObservable();
  }

  /** Avisos de un usuario; los administradores también ven los dirigidos a 'admin'. */
  listFor(userId: string, isAdmin = false): Observable<AppNotification[]> {
    return this.notifications$.pipe(map(list => this.filterFor(list, userId, isAdmin)));
  }

  filterFor(list: AppNotification[], userId: string, isAdmin = false): AppNotification[] {
    return list.filter(n => this.isFor(n, userId, isAdmin));
  }

  unreadCount(userId: string, isAdmin = false): Observable<number> {
    return this.listFor(userId, isAdmin).pipe(map(list => list.filter(n => !n.read).length));
  }

  /** Crea un aviso y lo devuelve. */
  push(data: NewNotification): AppNotification {
    const notification: AppNotification = {
      ...data,
      id: `aviso-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      read: false
    };
    const sameRecipient = this.notifications$.value.filter(n => n.recipient === data.recipient);
    const overflow = new Set(sameRecipient.slice(MAX_PER_RECIPIENT - 1).map(n => n.id));
    this.save([notification, ...this.notifications$.value.filter(n => !overflow.has(n.id))]);
    return notification;
  }

  /** Marca un aviso como leído. Devuelve false si no existía. */
  markRead(id: string): boolean {
    const exists = this.notifications$.value.some(n => n.id === id);
    if (exists) {
      this.save(this.notifications$.value.map(n => n.id === id ? { ...n, read: true } : n));
    }
    return exists;
  }

  /** Marca todos los avisos del usuario como leídos y devuelve cuántos cambiaron. */
  markAllRead(userId: string, isAdmin = false): number {
    let changed = 0;
    this.save(this.notifications$.value.map(n => {
      if (!n.read && this.isFor(n, userId, isAdmin)) {
        changed++;
        return { ...n, read: true };
      }
      return n;
    }));
    return changed;
  }

  /** Elimina un aviso. Devuelve false si no existía. */
  remove(id: string): boolean {
    const before = this.notifications$.value.length;
    this.save(this.notifications$.value.filter(n => n.id !== id));
    return this.notifications$.value.length < before;
  }

  private isFor(n: AppNotification, userId: string, isAdmin: boolean): boolean {
    return n.recipient === userId || (isAdmin && n.recipient === ADMIN_RECIPIENT);
  }

  private read(): AppNotification[] {
    try {
      const data: unknown = JSON.parse(localStorage.getItem(NOTIFICATIONS_KEY) ?? '[]');
      return Array.isArray(data) ? data as AppNotification[] : [];
    } catch {
      return [];
    }
  }

  private save(list: AppNotification[]): boolean {
    localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(list));
    this.notifications$.next(list);
    return true;
  }
}

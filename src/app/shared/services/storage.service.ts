import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';

/**
 * SSR-safe wrapper over browser localStorage.
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly memoryFallback = new Map<string, string>();

  getItem<T>(key: string): T | null {
    const raw = this.readRaw(key);
    if (raw === null) {
      return null;
    }
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  setItem<T>(key: string, value: T): void {
    const serialized = JSON.stringify(value);
    if (isPlatformBrowser(this.platformId)) {
      try {
        window.localStorage.setItem(key, serialized);
        return;
      } catch {
        // Fallback to in-memory storage if quota exceeded or restricted
      }
    }
    this.memoryFallback.set(key, serialized);
  }

  removeItem(key: string): void {
    if (isPlatformBrowser(this.platformId)) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore storage errors
      }
    }
    this.memoryFallback.delete(key);
  }

  private readRaw(key: string): string | null {
    if (isPlatformBrowser(this.platformId)) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return this.memoryFallback.get(key) ?? null;
      }
    }
    return this.memoryFallback.get(key) ?? null;
  }
}

'use client';

import type { RuntimePatchEvent, RuntimePatchProtocol } from '@nexus/types';

export class IncrementalViewportSync {
  private pending: RuntimePatchProtocol[] = [];
  private frameId: number | null = null;
  private listeners = new Set<(patch: RuntimePatchProtocol) => void>();

  enqueue(event: RuntimePatchEvent): void {
    this.pending.push(event.patch);
    if (this.frameId !== null) {
      return;
    }

    this.frameId = window.requestAnimationFrame(() => {
      const batch = this.pending.splice(0);
      this.frameId = null;
      for (const patch of batch) {
        for (const listener of Array.from(this.listeners)) {
          listener(patch);
        }
      }
    });
  }

  onPatch(listener: (patch: RuntimePatchProtocol) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  dispose(): void {
    if (this.frameId !== null) {
      window.cancelAnimationFrame(this.frameId);
      this.frameId = null;
    }
    this.pending = [];
    this.listeners.clear();
  }
}

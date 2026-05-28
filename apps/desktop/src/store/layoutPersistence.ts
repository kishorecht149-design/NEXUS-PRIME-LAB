'use client';

import type { WorkspaceLayout } from './layoutStore';

const LAYOUT_STORAGE_KEY = 'nexus-layouts';
const ACTIVE_LAYOUT_KEY = 'nexus-active-layout';

export function saveLayoutsToStorage(layouts: WorkspaceLayout[], currentLayout: string) {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layouts));
    localStorage.setItem(ACTIVE_LAYOUT_KEY, currentLayout);
  } catch (error) {
    console.error('Failed to save layouts to storage:', error);
  }
}

export function loadLayoutsFromStorage() {
  if (typeof window === 'undefined') return null;

  try {
    const layoutsJson = localStorage.getItem(LAYOUT_STORAGE_KEY);
    const activeLayout = localStorage.getItem(ACTIVE_LAYOUT_KEY);

    if (layoutsJson) {
      const layouts: WorkspaceLayout[] = JSON.parse(layoutsJson);
      return { layouts, activeLayout: activeLayout || 'default' };
    }
  } catch (error) {
    console.error('Failed to load layouts from storage:', error);
  }

  return null;
}

export function clearLayoutStorage() {
  if (typeof window === 'undefined') return;

  try {
    localStorage.removeItem(LAYOUT_STORAGE_KEY);
    localStorage.removeItem(ACTIVE_LAYOUT_KEY);
  } catch (error) {
    console.error('Failed to clear layout storage:', error);
  }
}

export function exportLayout(layoutId: string, layouts: WorkspaceLayout[]) {
  const layout = layouts.find((l: WorkspaceLayout) => l.id === layoutId);

  if (!layout) {
    throw new Error(`Layout ${layoutId} not found`);
  }

  const dataStr = JSON.stringify(layout, null, 2);
  const dataBlob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(dataBlob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `nexus-layout-${layout.name.toLowerCase().replace(/\s+/g, '-')}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function importLayout(file: File): Promise<WorkspaceLayout> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const layout = JSON.parse(event.target?.result as string) as WorkspaceLayout;
        resolve(layout);
      } catch (error) {
        reject(new Error('Invalid layout file'));
      }
    };

    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

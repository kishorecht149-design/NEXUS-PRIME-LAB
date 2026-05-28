'use client';

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';

export type PanelId = string;
export type TabId = string;
export type DockZone = 'left' | 'right' | 'top' | 'bottom' | 'center' | 'floating';

export interface Tab {
  id: TabId;
  title: string;
  icon: string;
  component: string;
  closable: boolean;
}

export interface Panel {
  id: PanelId;
  type: 'dock' | 'floating';
  zone: DockZone;
  tabs: Tab[];
  activeTab: TabId;
  size: number; // percentage or pixels depending on context
  position?: { x: number; y: number };
  dimensions?: { width: number; height: number };
  splitDirection?: 'horizontal' | 'vertical';
  children?: Panel[]; // for nested splits
}

export interface WorkspaceLayout {
  id: string;
  name: string;
  panels: Panel[];
  activePanel: PanelId;
}

interface LayoutState {
  layouts: WorkspaceLayout[];
  currentLayout: string;
  panels: Panel[];
  activePanel: PanelId;
  isDragging: boolean;
  dragTarget: DockZone | null;

  // Layout operations
  createLayout: (name: string) => void;
  switchLayout: (layoutId: string) => void;
  deleteLayout: (layoutId: string) => void;
  saveCurrentLayout: () => void;

  // Panel operations
  addPanel: (panel: Omit<Panel, 'id'>) => void;
  removePanel: (panelId: PanelId) => void;
  updatePanel: (panelId: PanelId, updates: Partial<Panel>) => void;
  setActivePanel: (panelId: PanelId) => void;

  // Tab operations
  addTab: (panelId: PanelId, tab: Tab) => void;
  removeTab: (panelId: PanelId, tabId: TabId) => void;
  setActiveTab: (panelId: PanelId, tabId: TabId) => void;
  moveTab: (fromPanelId: PanelId, toPanelId: PanelId, tabId: TabId) => void;

  // Docking operations
  dockPanel: (panelId: PanelId, zone: DockZone) => void;
  undockPanel: (panelId: PanelId) => void;
  splitPanel: (panelId: PanelId, direction: 'horizontal' | 'vertical') => void;
  resizePanel: (panelId: PanelId, size: number) => void;

  // Drag operations
  startDrag: (panelId: PanelId) => void;
  endDrag: () => void;
  setDragTarget: (zone: DockZone | null) => void;
}

const defaultLayouts: WorkspaceLayout[] = [
  {
    id: 'default',
    name: 'Default',
    panels: [],
    activePanel: '',
  },
  {
    id: 'pcb',
    name: 'PCB Workspace',
    panels: [],
    activePanel: '',
  },
  {
    id: 'schematic',
    name: 'Schematic Workspace',
    panels: [],
    activePanel: '',
  },
  {
    id: 'telemetry',
    name: 'Telemetry Workspace',
    panels: [],
    activePanel: '',
  },
];

export const useLayoutStore = create<LayoutState>()(
  immer((set) => ({
    layouts: defaultLayouts,
    currentLayout: 'default',
    panels: [],
    activePanel: '',
    isDragging: false,
    dragTarget: null,

    createLayout: (name) => {
      set((state) => {
        const newLayout: WorkspaceLayout = {
          id: `layout-${Date.now()}`,
          name,
          panels: state.panels,
          activePanel: state.activePanel,
        };
        state.layouts.push(newLayout);
      });
    },

    switchLayout: (layoutId) => {
      set((state) => {
        const layout = state.layouts.find((l) => l.id === layoutId);
        if (layout) {
          state.currentLayout = layoutId;
          state.panels = layout.panels;
          state.activePanel = layout.activePanel;
        }
      });
    },

    deleteLayout: (layoutId) => {
      set((state) => {
        state.layouts = state.layouts.filter((l) => l.id !== layoutId);
        if (state.currentLayout === layoutId) {
          state.currentLayout = 'default';
        }
      });
    },

    saveCurrentLayout: () => {
      set((state) => {
        const layout = state.layouts.find((l) => l.id === state.currentLayout);
        if (layout) {
          layout.panels = state.panels;
          layout.activePanel = state.activePanel;
        }
      });
    },

    addPanel: (panel) => {
      set((state) => {
        const newPanel: Panel = {
          ...panel,
          id: `panel-${Date.now()}`,
        };
        state.panels.push(newPanel);
        state.activePanel = newPanel.id;
      });
    },

    removePanel: (panelId) => {
      set((state) => {
        state.panels = state.panels.filter((p) => p.id !== panelId);
        if (state.activePanel === panelId) {
          state.activePanel = state.panels[0]?.id || '';
        }
      });
    },

    updatePanel: (panelId, updates) => {
      set((state) => {
        const panel = state.panels.find((p) => p.id === panelId);
        if (panel) {
          Object.assign(panel, updates);
        }
      });
    },

    setActivePanel: (panelId) => {
      set((state) => {
        state.activePanel = panelId;
      });
    },

    addTab: (panelId, tab) => {
      set((state) => {
        const panel = state.panels.find((p) => p.id === panelId);
        if (panel) {
          panel.tabs.push(tab);
          panel.activeTab = tab.id;
        }
      });
    },

    removeTab: (panelId, tabId) => {
      set((state) => {
        const panel = state.panels.find((p) => p.id === panelId);
        if (panel) {
          panel.tabs = panel.tabs.filter((t) => t.id !== tabId);
          if (panel.activeTab === tabId) {
            panel.activeTab = panel.tabs[0]?.id || '';
          }
          if (panel.tabs.length === 0) {
            state.panels = state.panels.filter((p) => p.id !== panelId);
          }
        }
      });
    },

    setActiveTab: (panelId, tabId) => {
      set((state) => {
        const panel = state.panels.find((p) => p.id === panelId);
        if (panel) {
          panel.activeTab = tabId;
        }
      });
    },

    moveTab: (fromPanelId, toPanelId, tabId) => {
      set((state) => {
        const fromPanel = state.panels.find((p) => p.id === fromPanelId);
        const toPanel = state.panels.find((p) => p.id === toPanelId);

        if (fromPanel && toPanel) {
          const tabIndex = fromPanel.tabs.findIndex((t) => t.id === tabId);
          if (tabIndex !== -1) {
            const tab = fromPanel.tabs[tabIndex];
            if (tab) {
              fromPanel.tabs.splice(tabIndex, 1);
              toPanel.tabs.push(tab);
              toPanel.activeTab = tab.id;

              if (fromPanel.tabs.length === 0) {
                state.panels = state.panels.filter((p) => p.id !== fromPanelId);
              }
            }
          }
        }
      });
    },

    dockPanel: (panelId, zone) => {
      set((state) => {
        const panel = state.panels.find((p) => p.id === panelId);
        if (panel) {
          panel.type = 'dock';
          panel.zone = zone;
          delete panel.position;
          delete panel.dimensions;
        }
      });
    },

    undockPanel: (panelId) => {
      set((state) => {
        const panel = state.panels.find((p) => p.id === panelId);
        if (panel) {
          panel.type = 'floating';
          panel.zone = 'floating';
          panel.position = { x: 100, y: 100 };
          panel.dimensions = { width: 400, height: 300 };
        }
      });
    },

    splitPanel: (panelId, direction) => {
      set((state) => {
        const panel = state.panels.find((p) => p.id === panelId);
        if (panel) {
          panel.splitDirection = direction;
          panel.children = [
            {
              ...panel,
              id: `${panel.id}-1`,
              size: 50,
            },
            {
              ...panel,
              id: `${panel.id}-2`,
              size: 50,
            },
          ];
        }
      });
    },

    resizePanel: (panelId, size) => {
      set((state) => {
        const panel = state.panels.find((p) => p.id === panelId);
        if (panel) {
          panel.size = size;
        }
      });
    },

    startDrag: (panelId) => {
      set((state) => {
        state.isDragging = true;
        state.activePanel = panelId;
      });
    },

    endDrag: () => {
      set((state) => {
        state.isDragging = false;
        state.dragTarget = null;
      });
    },

    setDragTarget: (zone) => {
      set((state) => {
        state.dragTarget = zone;
      });
    },
  }))
);

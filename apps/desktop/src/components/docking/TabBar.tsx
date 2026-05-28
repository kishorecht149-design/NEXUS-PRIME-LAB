'use client';

import React from 'react';
import { useLayoutStore, type Tab } from '../../store/layoutStore';

interface TabBarProps {
  panelId: string;
  tabs: Tab[];
  activeTab: string;
  onTabClick: (tabId: string) => void;
  onTabClose: (tabId: string) => void;
}

export function TabBar({ panelId, tabs, activeTab, onTabClick, onTabClose }: TabBarProps) {
  const { moveTab } = useLayoutStore();
  const [draggedTab, setDraggedTab] = React.useState<string | null>(null);

  const handleTabDragStart = (e: React.DragEvent, tabId: string) => {
    setDraggedTab(tabId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleTabDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleTabDrop = (e: React.DragEvent, targetPanelId: string) => {
    e.preventDefault();
    if (draggedTab && targetPanelId !== panelId) {
      moveTab(panelId, targetPanelId, draggedTab);
    }
    setDraggedTab(null);
  };

  const handleTabDragEnd = () => {
    setDraggedTab(null);
  };

  return (
    <div className="flex items-center bg-[#0d1420] border-b border-[#1e2d42]">
      {tabs.map((tab) => (
        <div
          key={tab.id}
          draggable
          onDragStart={(e) => handleTabDragStart(e, tab.id)}
          onDragOver={handleTabDragOver}
          onDrop={(e) => handleTabDrop(e, panelId)}
          onDragEnd={handleTabDragEnd}
          onClick={() => onTabClick(tab.id)}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs cursor-pointer border-r border-[#1e2d42] transition-colors ${
            activeTab === tab.id
              ? 'bg-[#0a1018] text-cyan-300 border-b-2 border-b-cyan-500'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0f1824]'
          }`}
        >
          <span className="truncate max-w-[120px]">{tab.title}</span>
          {tab.closable && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onTabClose(tab.id);
              }}
              className="p-0.5 hover:bg-red-500/20 rounded transition-colors text-slate-500 hover:text-red-400"
              title="Close tab"
            >
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

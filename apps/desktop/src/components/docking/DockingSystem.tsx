'use client';

import { useLayoutStore } from '../../store/layoutStore';
import { DockZone } from './DockZone';
import { DraggablePanel } from './DraggablePanel';
import { ResizableSplit } from './ResizableSplit';
import { TabBar } from './TabBar';

export function DockingSystem() {
  const { panels, setActiveTab, removeTab, dockPanel } = useLayoutStore();

  const handleTabClick = (panelId: string, tabId: string) => {
    setActiveTab(panelId, tabId);
  };

  const handleTabClose = (panelId: string, tabId: string) => {
    removeTab(panelId, tabId);
  };

  const handleDock = (panelId: string, zone: 'left' | 'right' | 'top' | 'bottom' | 'center') => {
    dockPanel(panelId, zone);
  };

  return (
    <div className="flex h-full w-full">
      {/* Left Dock Zone */}
      <DockZone zone="left" onDrop={(panelId) => handleDock(panelId, 'left')}>
        {panels
          .filter((p) => p.zone === 'left' && p.type === 'dock')
          .map((panel) => (
            <DraggablePanel key={panel.id} panel={panel}>
              <TabBar
                panelId={panel.id}
                tabs={panel.tabs}
                activeTab={panel.activeTab}
                onTabClick={(tabId) => handleTabClick(panel.id, tabId)}
                onTabClose={(tabId) => handleTabClose(panel.id, tabId)}
              />
              <div className="p-2">
                {panel.tabs.find((t) => t.id === panel.activeTab)?.component || 'Content'}
              </div>
            </DraggablePanel>
          ))}
      </DockZone>

      {/* Center Zone with Resizable Splits */}
      <DockZone
        zone="center"
        onDrop={(panelId) => handleDock(panelId, 'center')}
        className="flex-1"
      >
        <ResizableSplit direction="horizontal" defaultSizes={[70, 30]}>
          {/* Main Workspace */}
          <div className="flex flex-col">
            <ResizableSplit direction="vertical" defaultSizes={[60, 40]}>
              <DockZone zone="top" onDrop={(panelId) => handleDock(panelId, 'top')}>
                {panels
                  .filter((p) => p.zone === 'top' && p.type === 'dock')
                  .map((panel) => (
                    <DraggablePanel key={panel.id} panel={panel}>
                      <TabBar
                        panelId={panel.id}
                        tabs={panel.tabs}
                        activeTab={panel.activeTab}
                        onTabClick={(tabId) => handleTabClick(panel.id, tabId)}
                        onTabClose={(tabId) => handleTabClose(panel.id, tabId)}
                      />
                      <div className="p-2">
                        {panel.tabs.find((t) => t.id === panel.activeTab)?.component || 'Content'}
                      </div>
                    </DraggablePanel>
                  ))}
              </DockZone>

              <DockZone zone="bottom" onDrop={(panelId) => handleDock(panelId, 'bottom')}>
                {panels
                  .filter((p) => p.zone === 'bottom' && p.type === 'dock')
                  .map((panel) => (
                    <DraggablePanel key={panel.id} panel={panel}>
                      <TabBar
                        panelId={panel.id}
                        tabs={panel.tabs}
                        activeTab={panel.activeTab}
                        onTabClick={(tabId) => handleTabClick(panel.id, tabId)}
                        onTabClose={(tabId) => handleTabClose(panel.id, tabId)}
                      />
                      <div className="p-2">
                        {panel.tabs.find((t) => t.id === panel.activeTab)?.component || 'Content'}
                      </div>
                    </DraggablePanel>
                  ))}
              </DockZone>
            </ResizableSplit>
          </div>

          {/* Right Dock Zone */}
          <DockZone zone="right" onDrop={(panelId) => handleDock(panelId, 'right')}>
            {panels
              .filter((p) => p.zone === 'right' && p.type === 'dock')
              .map((panel) => (
                <DraggablePanel key={panel.id} panel={panel}>
                  <TabBar
                    panelId={panel.id}
                    tabs={panel.tabs}
                    activeTab={panel.activeTab}
                    onTabClick={(tabId) => handleTabClick(panel.id, tabId)}
                    onTabClose={(tabId) => handleTabClose(panel.id, tabId)}
                  />
                  <div className="p-2">
                    {panel.tabs.find((t) => t.id === panel.activeTab)?.component || 'Content'}
                  </div>
                </DraggablePanel>
              ))}
          </DockZone>
        </ResizableSplit>
      </DockZone>

      {/* Floating Panels */}
      {panels
        .filter((p) => p.type === 'floating')
        .map((panel) => (
          <DraggablePanel key={panel.id} panel={panel}>
            <TabBar
              panelId={panel.id}
              tabs={panel.tabs}
              activeTab={panel.activeTab}
              onTabClick={(tabId) => handleTabClick(panel.id, tabId)}
              onTabClose={(tabId) => handleTabClose(panel.id, tabId)}
            />
            <div className="p-2">
              {panel.tabs.find((t) => t.id === panel.activeTab)?.component || 'Content'}
            </div>
          </DraggablePanel>
        ))}
    </div>
  );
}

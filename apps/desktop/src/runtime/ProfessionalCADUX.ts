'use client';

export interface UXConfig {
  zoomCurve: 'linear' | 'exponential' | 'logarithmic';
  zoomSensitivity: number;
  panSmoothness: number;
  dragThreshold: number;
  hoverDelay: number;
  selectionLatency: number;
  routingSnapDistance: number;
  viewportResponsiveness: number;
  keyboardRepeatDelay: number;
  contextMenuDelay: number;
  cursorPrecision: number;
  snapFeedbackDuration: number;
}

export interface InteractionState {
  isDragging: boolean;
  isHovering: boolean;
  isSelecting: boolean;
  isRouting: boolean;
  isPanning: boolean;
  isZooming: boolean;
  activeTool: string;
  cursorPosition: { x: number; y: number } | null;
  lastInteractionTime: number;
}

export class ProfessionalCADUX {
  private config: UXConfig;
  private interactionState: InteractionState;
  private keyboardShortcuts: Map<string, () => void> = new Map();
  private cursorSystem: CursorSystem;
  private snapFeedbackSystem: SnapFeedbackSystem;

  constructor() {
    this.config = {
      zoomCurve: 'exponential',
      zoomSensitivity: 1.2,
      panSmoothness: 0.3,
      dragThreshold: 3,
      hoverDelay: 150,
      selectionLatency: 50,
      routingSnapDistance: 5,
      viewportResponsiveness: 16,
      keyboardRepeatDelay: 500,
      contextMenuDelay: 200,
      cursorPrecision: 0.1,
      snapFeedbackDuration: 300,
    };

    this.interactionState = {
      isDragging: false,
      isHovering: false,
      isSelecting: false,
      isRouting: false,
      isPanning: false,
      isZooming: false,
      activeTool: 'select',
      cursorPosition: null,
      lastInteractionTime: Date.now(),
    };

    this.cursorSystem = new CursorSystem();
    this.snapFeedbackSystem = new SnapFeedbackSystem();

    this.initializeDefaultShortcuts();
  }

  getConfig(): UXConfig {
    return { ...this.config };
  }

  setConfig(config: Partial<UXConfig>): void {
    Object.assign(this.config, config);
  }

  getInteractionState(): InteractionState {
    return { ...this.interactionState };
  }

  setInteractionState(state: Partial<InteractionState>): void {
    Object.assign(this.interactionState, state);
    this.interactionState.lastInteractionTime = Date.now();
  }

  // Zoom Curve Precision
  calculateZoom(delta: number, currentZoom: number): number {
    switch (this.config.zoomCurve) {
      case 'linear':
        return currentZoom + delta * this.config.zoomSensitivity;
      case 'exponential':
        return currentZoom * Math.pow(this.config.zoomSensitivity, delta > 0 ? 1 : -1);
      case 'logarithmic':
        return currentZoom * (1 + delta * this.config.zoomSensitivity * 0.1);
      default:
        return currentZoom;
    }
  }

  clampZoom(zoom: number, minZoom: number, maxZoom: number): number {
    return Math.max(minZoom, Math.min(maxZoom, zoom));
  }

  // Panning Smoothness
  applyPanSmoothing(currentPan: { x: number; y: number }, targetPan: { x: number; y: number }): { x: number; y: number } {
    const smoothing = this.config.panSmoothness;
    return {
      x: currentPan.x + (targetPan.x - currentPan.x) * smoothing,
      y: currentPan.y + (targetPan.y - currentPan.y) * smoothing,
    };
  }

  // Drag Thresholds
  shouldStartDrag(distance: number): boolean {
    return distance >= this.config.dragThreshold;
  }

  // Hover Timing
  shouldTriggerHover(elapsedTime: number): boolean {
    return elapsedTime >= this.config.hoverDelay;
  }

  // Selection Latency
  shouldTriggerSelection(elapsedTime: number): boolean {
    return elapsedTime >= this.config.selectionLatency;
  }

  // Routing Ergonomics
  shouldSnapToGrid(distance: number): boolean {
    return distance <= this.config.routingSnapDistance;
  }

  // Viewport Responsiveness
  shouldUpdateViewport(elapsedTime: number): boolean {
    return elapsedTime >= this.config.viewportResponsiveness;
  }

  // Keyboard Workflows
  registerShortcut(key: string, callback: () => void): void {
    this.keyboardShortcuts.set(key, callback);
  }

  unregisterShortcut(key: string): void {
    this.keyboardShortcuts.delete(key);
  }

  handleKeyPress(key: string, modifiers: { ctrl: boolean; shift: boolean; alt: boolean }): boolean {
    const shortcutKey = this.buildShortcutKey(key, modifiers);
    const callback = this.keyboardShortcuts.get(shortcutKey);
    if (callback) {
      callback();
      return true;
    }
    return false;
  }

  private buildShortcutKey(key: string, modifiers: { ctrl: boolean; shift: boolean; alt: boolean }): string {
    const parts: string[] = [];
    if (modifiers.ctrl) parts.push('Ctrl');
    if (modifiers.shift) parts.push('Shift');
    if (modifiers.alt) parts.push('Alt');
    parts.push(key.toUpperCase());
    return parts.join('+');
  }

  private initializeDefaultShortcuts(): void {
    this.registerShortcut('Ctrl+Z', () => console.log('Undo'));
    this.registerShortcut('Ctrl+Shift+Z', () => console.log('Redo'));
    this.registerShortcut('Ctrl+C', () => console.log('Copy'));
    this.registerShortcut('Ctrl+V', () => console.log('Paste'));
    this.registerShortcut('Ctrl+X', () => console.log('Cut'));
    this.registerShortcut('Ctrl+A', () => console.log('Select All'));
    this.registerShortcut('Delete', () => console.log('Delete'));
    this.registerShortcut('Escape', () => console.log('Cancel'));
    this.registerShortcut('R', () => console.log('Rotate'));
    this.registerShortcut('F', () => console.log('Flip'));
    this.registerShortcut('M', () => console.log('Move'));
    this.registerShortcut('W', () => console.log('Wire'));
    this.registerShortcut('T', () => console.log('Trace'));
    this.registerShortcut('V', () => console.log('Via'));
    this.registerShortcut('Space', () => console.log('Pan'));
    this.registerShortcut('Ctrl+Space', () => console.log('Zoom to Fit'));
    this.registerShortcut('Ctrl+0', () => console.log('Reset View'));
    this.registerShortcut('Ctrl++', () => console.log('Zoom In'));
    this.registerShortcut('Ctrl+-', () => console.log('Zoom Out'));
    this.registerShortcut('Ctrl+F', () => console.log('Find'));
    this.registerShortcut('Ctrl+G', () => console.log('Find Next'));
    this.registerShortcut('Ctrl+S', () => console.log('Save'));
    this.registerShortcut('Ctrl+Shift+S', () => console.log('Save As'));
  }

  // Engineering Cursor System
  getCursorSystem(): CursorSystem {
    return this.cursorSystem;
  }

  setCursorType(type: 'default' | 'crosshair' | 'move' | 'pointer' | 'grab' | 'grabbing' | 'text' | 'wait' | 'help' | 'nwse-resize' | 'nesw-resize' | 'ns-resize' | 'ew-resize'): void {
    this.cursorSystem.setCursorType(type);
  }

  setCursorPrecision(precision: number): void {
    this.config.cursorPrecision = precision;
    this.cursorSystem.setPrecision(precision);
  }

  // Precision Snapping Feedback
  showSnapFeedback(position: { x: number; y: number }, type: 'grid' | 'object' | 'pin' | 'via'): void {
    this.snapFeedbackSystem.showFeedback(position, type, this.config.snapFeedbackDuration);
  }

  hideSnapFeedback(): void {
    this.snapFeedbackSystem.hideFeedback();
  }

  // Interaction State Indicators
  updateInteractionIndicator(state: Partial<InteractionState>): void {
    this.setInteractionState(state);
  }

  getInteractionIndicator(): string {
    const indicators: string[] = [];
    if (this.interactionState.isDragging) indicators.push('DRAG');
    if (this.interactionState.isHovering) indicators.push('HOVER');
    if (this.interactionState.isSelecting) indicators.push('SELECT');
    if (this.interactionState.isRouting) indicators.push('ROUTE');
    if (this.interactionState.isPanning) indicators.push('PAN');
    if (this.interactionState.isZooming) indicators.push('ZOOM');
    return indicators.join(' | ') || 'IDLE';
  }

  // Context Menu Responsiveness
  shouldShowContextMenu(elapsedTime: number): boolean {
    return elapsedTime >= this.config.contextMenuDelay;
  }

  // Engineering Shortcuts
  getShortcutHelp(): Array<{ key: string; description: string }> {
    return [
      { key: 'Ctrl+Z', description: 'Undo' },
      { key: 'Ctrl+Shift+Z', description: 'Redo' },
      { key: 'Ctrl+C', description: 'Copy' },
      { key: 'Ctrl+V', description: 'Paste' },
      { key: 'Ctrl+X', description: 'Cut' },
      { key: 'Ctrl+A', description: 'Select All' },
      { key: 'Delete', description: 'Delete Selection' },
      { key: 'Escape', description: 'Cancel Operation' },
      { key: 'R', description: 'Rotate' },
      { key: 'F', description: 'Flip' },
      { key: 'M', description: 'Move' },
      { key: 'W', description: 'Wire' },
      { key: 'T', description: 'Trace' },
      { key: 'V', description: 'Via' },
      { key: 'Space', description: 'Pan Mode' },
      { key: 'Ctrl+Space', description: 'Zoom to Fit' },
      { key: 'Ctrl+0', description: 'Reset View' },
      { key: 'Ctrl++', description: 'Zoom In' },
      { key: 'Ctrl+-', description: 'Zoom Out' },
      { key: 'Ctrl+F', description: 'Find' },
      { key: 'Ctrl+G', description: 'Find Next' },
      { key: 'Ctrl+S', description: 'Save' },
    ];
  }

  dispose(): void {
    this.keyboardShortcuts.clear();
    this.cursorSystem.dispose();
    this.snapFeedbackSystem.dispose();
  }
}

class CursorSystem {
  private cursorType: string = 'default';
  private precision: number = 0.1;
  private customCursors: Map<string, string> = new Map();

  setCursorType(type: string): void {
    this.cursorType = type;
  }

  getCursorType(): string {
    return this.cursorType;
  }

  setPrecision(precision: number): void {
    this.precision = precision;
  }

  getPrecision(): number {
    return this.precision;
  }

  registerCustomCursor(name: string, cursor: string): void {
    this.customCursors.set(name, cursor);
  }

  getCustomCursor(name: string): string | null {
    return this.customCursors.get(name) || null;
  }

  dispose(): void {
    this.customCursors.clear();
  }
}

class SnapFeedbackSystem {
  private feedback: { position: { x: number; y: number }; type: string; timestamp: number } | null = null;
  private feedbackDuration: number = 300;

  showFeedback(position: { x: number; y: number }, type: string, duration: number): void {
    this.feedback = {
      position,
      type,
      timestamp: Date.now(),
    };
    this.feedbackDuration = duration;
  }

  hideFeedback(): void {
    this.feedback = null;
  }

  getFeedback(): { position: { x: number; y: number }; type: string; timestamp: number } | null {
    if (!this.feedback) return null;

    const elapsed = Date.now() - this.feedback.timestamp;
    if (elapsed > this.feedbackDuration) {
      this.feedback = null;
      return null;
    }

    return this.feedback;
  }

  dispose(): void {
    this.feedback = null;
  }
}

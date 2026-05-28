// GPU-Accelerated Infinite Zoom Canvas for NEXUS LAB
// Built with Three.js/WebGL for high-performance rendering

import * as THREE from 'three';

export enum VisualizationMode {
  SYMBOL = 'symbol',
  HYPER_REAL = 'hyper_real',
}

export interface CanvasConfig {
  width: number;
  height: number;
  backgroundColor: string;
  gridColor: string;
  gridSize: number;
}

export interface ComponentInstance {
  id: string;
  componentId: string;
  position: { x: number; y: number };
  rotation: number;
  scale: number;
  mode: VisualizationMode;
}

export interface WireConnection {
  id: string;
  fromComponentId: string;
  fromPinId: string;
  toComponentId: string;
  toPinId: string;
  signalActive: boolean;
  signalDirection: 'forward' | 'backward' | 'bidirectional';
}

export class InfiniteCanvas {
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private renderer: THREE.WebGLRenderer;
  private canvas: HTMLCanvasElement;
  private config: CanvasConfig;
  private zoom: number = 1;
  private pan: { x: number; y: number } = { x: 0, y: 0 };
  private components: Map<string, ComponentInstance> = new Map();
  private wires: Map<string, WireConnection> = new Map();
  private gridHelper: THREE.GridHelper;
  private signalAnimations: Map<string, THREE.Mesh> = new Map();

  constructor(canvas: HTMLCanvasElement, config: CanvasConfig) {
    this.canvas = canvas;
    this.config = config;

    // Initialize Three.js scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(config.backgroundColor);

    // Initialize orthographic camera for 2D canvas
    const aspect = config.width / config.height;
    const frustumSize = 1000;
    this.camera = new THREE.OrthographicCamera(
      frustumSize * aspect / -2,
      frustumSize * aspect / 2,
      frustumSize / 2,
      frustumSize / -2,
      0.1,
      10000
    );
    this.camera.position.z = 1000;

    // Initialize WebGL renderer
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setSize(config.width, config.height);
    this.renderer.setPixelRatio(window.devicePixelRatio);

    // Create grid
    this.gridHelper = new THREE.GridHelper(10000, 100, config.gridColor, config.gridColor);
    this.gridHelper.rotation.x = Math.PI / 2;
    this.scene.add(this.gridHelper);

    // Setup event listeners
    this.setupEventListeners();

    // Start render loop
    this.animate();
  }

  private setupEventListeners(): void {
    let isDragging = false;
    let lastMousePosition = { x: 0, y: 0 };

    this.canvas.addEventListener('mousedown', (e) => {
      isDragging = true;
      lastMousePosition = { x: e.clientX, y: e.clientY };
    });

    this.canvas.addEventListener('mousemove', (e) => {
      if (isDragging) {
        const deltaX = e.clientX - lastMousePosition.x;
        const deltaY = e.clientY - lastMousePosition.y;
        this.pan.x -= deltaX / this.zoom;
        this.pan.y += deltaY / this.zoom;
        lastMousePosition = { x: e.clientX, y: e.clientY };
        this.updateCamera();
      }
    });

    this.canvas.addEventListener('mouseup', () => {
      isDragging = false;
    });

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
      this.zoom *= zoomFactor;
      this.zoom = Math.max(0.1, Math.min(10, this.zoom));
      this.updateCamera();
    });
  }

  private updateCamera(): void {
    this.camera.left = (-this.config.width / 2) / this.zoom + this.pan.x;
    this.camera.right = (this.config.width / 2) / this.zoom + this.pan.x;
    this.camera.top = (this.config.height / 2) / this.zoom + this.pan.y;
    this.camera.bottom = (-this.config.height / 2) / this.zoom + this.pan.y;
    this.camera.updateProjectionMatrix();
  }

  addComponent(instance: ComponentInstance): void {
    this.components.set(instance.id, instance);
    this.renderComponent(instance);
  }

  removeComponent(instanceId: string): void {
    const instance = this.components.get(instanceId);
    if (instance) {
      // Remove from scene
      const mesh = this.scene.getObjectByName(instance.id);
      if (mesh) {
        this.scene.remove(mesh);
      }
      this.components.delete(instanceId);
    }
  }

  private renderComponent(instance: ComponentInstance): void {
    // Create component mesh based on visualization mode
    const geometry = new THREE.PlaneGeometry(100, 100);
    const material = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.8
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(instance.position.x, instance.position.y, 0);
    mesh.rotation.z = instance.rotation;
    mesh.scale.set(instance.scale, instance.scale, 1);
    mesh.name = instance.id;
    this.scene.add(mesh);
  }

  addWire(wire: WireConnection): void {
    this.wires.set(wire.id, wire);
    this.renderWire(wire);
  }

  removeWire(wireId: string): void {
    const wire = this.wires.get(wireId);
    if (wire) {
      const line = this.scene.getObjectByName(`wire-${wireId}`);
      if (line) {
        this.scene.remove(line);
      }
      this.wires.delete(wireId);
    }
  }

  private renderWire(wire: WireConnection): void {
    const fromComponent = this.components.get(wire.fromComponentId);
    const toComponent = this.components.get(wire.toComponentId);

    if (!fromComponent || !toComponent) return;

    const points = [
      new THREE.Vector3(fromComponent.position.x, fromComponent.position.y, 0),
      new THREE.Vector3(toComponent.position.x, toComponent.position.y, 0)
    ];

    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = new THREE.LineBasicMaterial({
      color: wire.signalActive ? 0x00ff00 : 0x00f0ff,
      linewidth: 2
    });
    const line = new THREE.Line(geometry, material);
    line.name = `wire-${wire.id}`;
    this.scene.add(line);

    // Add signal animation if active
    if (wire.signalActive) {
      this.addSignalAnimation(wire);
    }
  }

  private addSignalAnimation(wire: WireConnection): void {
    const fromComponent = this.components.get(wire.fromComponentId);
    const toComponent = this.components.get(wire.toComponentId);

    if (!fromComponent || !toComponent) return;

    const geometry = new THREE.SphereGeometry(5, 16, 16);
    const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
    const signal = new THREE.Mesh(geometry, material);
    signal.name = `signal-${wire.id}`;
    signal.position.set(fromComponent.position.x, fromComponent.position.y, 1);
    this.scene.add(signal);
    this.signalAnimations.set(wire.id, signal);
  }

  private animateSignalAnimations(): void {
    this.signalAnimations.forEach((signal, wireId) => {
      const wire = this.wires.get(wireId);
      if (!wire) return;

      const fromComponent = this.components.get(wire.fromComponentId);
      const toComponent = this.components.get(wire.toComponentId);

      if (!fromComponent || !toComponent) return;

      // Animate signal along the wire
      const direction = wire.signalDirection === 'backward' ? -1 : 1;
      const speed = 2;

      const dx = toComponent.position.x - fromComponent.position.x;
      const dy = toComponent.position.y - fromComponent.position.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      const progress = (Date.now() / 1000 * speed) % (distance / 10);
      const t = progress / (distance / 10);

      signal.position.x = fromComponent.position.x + dx * t * direction;
      signal.position.y = fromComponent.position.y + dy * t * direction;
    });
  }

  private animate(): void {
    requestAnimationFrame(() => this.animate());
    this.animateSignalAnimations();
    this.renderer.render(this.scene, this.camera);
  }

  resize(width: number, height: number): void {
    this.config.width = width;
    this.config.height = height;
    this.renderer.setSize(width, height);
    this.updateCamera();
  }

  setZoom(zoom: number): void {
    this.zoom = zoom;
    this.updateCamera();
  }

  setPan(x: number, y: number): void {
    this.pan = { x, y };
    this.updateCamera();
  }

  getZoom(): number {
    return this.zoom;
  }

  getPan(): { x: number; y: number } {
    return { ...this.pan };
  }

  dispose(): void {
    this.renderer.dispose();
    this.signalAnimations.forEach((signal) => {
      this.scene.remove(signal);
    });
  }
}

export function createInfiniteCanvas(canvas: HTMLCanvasElement, config: CanvasConfig): InfiniteCanvas {
  return new InfiniteCanvas(canvas, config);
}

// Plugin Runtime for NEXUS LAB
// Extensibility system for third-party plugins

export enum PluginState {
  UNLOADED = 'unloaded',
  LOADED = 'loaded',
  INITIALIZED = 'initialized',
  ACTIVATED = 'activated',
  DEACTIVATED = 'deactivated',
  ERROR = 'error',
}

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  main: string;
  dependencies?: string[];
  permissions?: string[];
  config?: Record<string, any>;
}

export interface PluginAPI {
  registerComponent: (component: any) => void;
  registerTool: (tool: any) => void;
  registerCommand: (command: any) => void;
  registerHook: (hook: string, callback: Function) => void;
  getConfig: () => Record<string, any>;
  emit: (event: string, data?: any) => void;
  on: (event: string, callback: Function) => void;
}

export interface Plugin {
  manifest: PluginManifest;
  state: PluginState;
  instance?: any;
  error?: string;
}

export class PluginRuntime {
  private plugins: Map<string, Plugin> = new Map();
  private hooks: Map<string, Function[]> = new Map();
  private callbacks: Map<string, Function[]> = new Map();
  private api: PluginAPI;

  constructor() {
    this.api = {
      registerComponent: (component: any) => this.registerComponent(component),
      registerTool: (tool: any) => this.registerTool(tool),
      registerCommand: (command: any) => this.registerCommand(command),
      registerHook: (hook: string, callback: Function) => this.registerHook(hook, callback),
      getConfig: () => ({}),
      emit: (event: string, data?: any) => this.emit(event, data),
      on: (event: string, callback: Function) => this.on(event, callback),
    };
  }

  async loadPlugin(manifest: PluginManifest): Promise<boolean> {
    try {
      const plugin: Plugin = {
        manifest,
        state: PluginState.LOADED,
      };

      this.plugins.set(manifest.id, plugin);
      this.emit('pluginLoaded', manifest);
      return true;
    } catch (error) {
      this.emit('pluginError', { manifest, error });
      return false;
    }
  }

  async initializePlugin(pluginId: string): Promise<boolean> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin || plugin.state !== PluginState.LOADED) {
      return false;
    }

    try {
      // Initialize plugin
      // This is a placeholder - in production, load and execute plugin code
      plugin.state = PluginState.INITIALIZED;
      this.emit('pluginInitialized', plugin.manifest);
      return true;
    } catch (error) {
      plugin.state = PluginState.ERROR;
      plugin.error = String(error);
      this.emit('pluginError', { plugin, error });
      return false;
    }
  }

  async activatePlugin(pluginId: string): Promise<boolean> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin || plugin.state !== PluginState.INITIALIZED) {
      return false;
    }

    try {
      // Activate plugin
      if (plugin.instance && plugin.instance.activate) {
        await plugin.instance.activate(this.api);
      }
      plugin.state = PluginState.ACTIVATED;
      this.emit('pluginActivated', plugin.manifest);
      return true;
    } catch (error) {
      plugin.state = PluginState.ERROR;
      plugin.error = String(error);
      this.emit('pluginError', { plugin, error });
      return false;
    }
  }

  async deactivatePlugin(pluginId: string): Promise<boolean> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin || plugin.state !== PluginState.ACTIVATED) {
      return false;
    }

    try {
      // Deactivate plugin
      if (plugin.instance && plugin.instance.deactivate) {
        await plugin.instance.deactivate();
      }
      plugin.state = PluginState.DEACTIVATED;
      this.emit('pluginDeactivated', plugin.manifest);
      return true;
    } catch (error) {
      plugin.state = PluginState.ERROR;
      plugin.error = String(error);
      this.emit('pluginError', { plugin, error });
      return false;
    }
  }

  async unloadPlugin(pluginId: string): Promise<boolean> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) {
      return false;
    }

    try {
      // Unload plugin
      if (plugin.state === PluginState.ACTIVATED) {
        await this.deactivatePlugin(pluginId);
      }
      this.plugins.delete(pluginId);
      this.emit('pluginUnloaded', plugin.manifest);
      return true;
    } catch (error) {
      this.emit('pluginError', { plugin, error });
      return false;
    }
  }

  getPlugin(pluginId: string): Plugin | undefined {
    return this.plugins.get(pluginId);
  }

  getAllPlugins(): Plugin[] {
    return Array.from(this.plugins.values());
  }

  getPluginsByState(state: PluginState): Plugin[] {
    return Array.from(this.plugins.values()).filter((p) => p.state === state);
  }

  registerComponent(component: any): void {
    this.emit('componentRegistered', component);
  }

  registerTool(tool: any): void {
    this.emit('toolRegistered', tool);
  }

  registerCommand(command: any): void {
    this.emit('commandRegistered', command);
  }

  registerHook(hook: string, callback: Function): void {
    if (!this.hooks.has(hook)) {
      this.hooks.set(hook, []);
    }
    this.hooks.get(hook)!.push(callback);
  }

  async executeHook(hook: string, context?: any): Promise<any[]> {
    const callbacks = this.hooks.get(hook);
    if (!callbacks) return [];

    const results: any[] = [];
    for (const callback of callbacks) {
      try {
        const result = await callback(context);
        results.push(result);
      } catch (error) {
        this.emit('hookError', { hook, error });
      }
    }
    return results;
  }

  on(event: string, callback: Function): void {
    if (!this.callbacks.has(event)) {
      this.callbacks.set(event, []);
    }
    this.callbacks.get(event)!.push(callback);
  }

  off(event: string, callback: Function): void {
    const callbacks = this.callbacks.get(event);
    if (callbacks) {
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  private emit(event: string, data?: any): void {
    const callbacks = this.callbacks.get(event);
    if (callbacks) {
      callbacks.forEach((callback) => {
        callback(data);
      });
    }
  }

  getAPI(): PluginAPI {
    return this.api;
  }

  async loadAllPlugins(manifests: PluginManifest[]): Promise<{ success: string[]; failed: string[] }> {
    const success: string[] = [];
    const failed: string[] = [];

    for (const manifest of manifests) {
      const loaded = await this.loadPlugin(manifest);
      if (loaded) {
        success.push(manifest.id);
      } else {
        failed.push(manifest.id);
      }
    }

    return { success, failed };
  }

  async activateAllPlugins(): Promise<{ success: string[]; failed: string[] }> {
    const success: string[] = [];
    const failed: string[] = [];

    for (const [pluginId, plugin] of this.plugins) {
      if (plugin.state === PluginState.INITIALIZED) {
        const activated = await this.activatePlugin(pluginId);
        if (activated) {
          success.push(pluginId);
        } else {
          failed.push(pluginId);
        }
      }
    }

    return { success, failed };
  }

  async deactivateAllPlugins(): Promise<{ success: string[]; failed: string[] }> {
    const success: string[] = [];
    const failed: string[] = [];

    for (const [pluginId, plugin] of this.plugins) {
      if (plugin.state === PluginState.ACTIVATED) {
        const deactivated = await this.deactivatePlugin(pluginId);
        if (deactivated) {
          success.push(pluginId);
        } else {
          failed.push(pluginId);
        }
      }
    }

    return { success, failed };
  }

  async unloadAllPlugins(): Promise<{ success: string[]; failed: string[] }> {
    const success: string[] = [];
    const failed: string[] = [];

    const pluginIds = Array.from(this.plugins.keys());
    for (const pluginId of pluginIds) {
      const unloaded = await this.unloadPlugin(pluginId);
      if (unloaded) {
        success.push(pluginId);
      } else {
        failed.push(pluginId);
      }
    }

    return { success, failed };
  }
}

// Singleton instance
export const pluginRuntime = new PluginRuntime();

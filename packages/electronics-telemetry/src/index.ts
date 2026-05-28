// Telemetry Engine for NEXUS LAB
// Real-time data visualization and monitoring

export enum TelemetryDataType {
  VOLTAGE = 'voltage',
  CURRENT = 'current',
  TEMPERATURE = 'temperature',
  HUMIDITY = 'humidity',
  PRESSURE = 'pressure',
  ACCELERATION = 'acceleration',
  GYROSCOPE = 'gyroscope',
  MAGNETOMETER = 'magnetometer',
  DISTANCE = 'distance',
  LIGHT = 'light',
  SOUND = 'sound',
  CUSTOM = 'custom',
}

export interface TelemetryDataPoint {
  timestamp: number;
  value: number;
  unit: string;
  metadata?: Record<string, any>;
}

export interface TelemetryChannel {
  id: string;
  name: string;
  type: TelemetryDataType;
  unit: string;
  min: number;
  max: number;
  enabled: boolean;
  data: TelemetryDataPoint[];
  bufferSize: number;
  alertThresholds?: {
    low?: number;
    high?: number;
  };
}

export interface TelemetryConfig {
  bufferSize: number;
  sampleRate: number;
  enabled: boolean;
}

export class TelemetryEngine {
  private channels: Map<string, TelemetryChannel> = new Map();
  private config: TelemetryConfig;
  private callbacks: Map<string, Function[]> = new Map();
  private running: boolean = false;

  constructor(config: TelemetryConfig) {
    this.config = config;
  }

  createChannel(channel: TelemetryChannel): void {
    channel.data = [];
    channel.bufferSize = this.config.bufferSize;
    this.channels.set(channel.id, channel);
  }

  getChannel(id: string): TelemetryChannel | undefined {
    return this.channels.get(id);
  }

  deleteChannel(id: string): void {
    this.channels.delete(id);
  }

  addDataPoint(channelId: string, value: number, metadata?: Record<string, any>): void {
    const channel = this.channels.get(channelId);
    if (!channel || !channel.enabled) return;

    const dataPoint: TelemetryDataPoint = {
      timestamp: Date.now(),
      value,
      unit: channel.unit,
      metadata,
    };

    channel.data.push(dataPoint);

    // Maintain buffer size
    if (channel.data.length > channel.bufferSize) {
      channel.data.shift();
    }

    // Check alert thresholds
    this.checkAlertThresholds(channel, dataPoint);

    // Emit data event
    this.emit('data', { channelId, dataPoint });
  }

  private checkAlertThresholds(channel: TelemetryChannel, dataPoint: TelemetryDataPoint): void {
    if (!channel.alertThresholds) return;

    if (channel.alertThresholds.low !== undefined && dataPoint.value < channel.alertThresholds.low) {
      this.emit('alert', {
        channelId: channel.id,
        type: 'low',
        threshold: channel.alertThresholds.low,
        value: dataPoint.value,
      });
    }

    if (channel.alertThresholds.high !== undefined && dataPoint.value > channel.alertThresholds.high) {
      this.emit('alert', {
        channelId: channel.id,
        type: 'high',
        threshold: channel.alertThresholds.high,
        value: dataPoint.value,
      });
    }
  }

  getChannelData(channelId: string, limit?: number): TelemetryDataPoint[] {
    const channel = this.channels.get(channelId);
    if (!channel) return [];

    if (limit) {
      return channel.data.slice(-limit);
    }
    return channel.data;
  }

  getLatestDataPoint(channelId: string): TelemetryDataPoint | undefined {
    const channel = this.channels.get(channelId);
    if (!channel || channel.data.length === 0) return undefined;
    return channel.data[channel.data.length - 1];
  }

  getChannelStatistics(channelId: string): {
    min: number;
    max: number;
    avg: number;
    count: number;
  } | null {
    const channel = this.channels.get(channelId);
    if (!channel || channel.data.length === 0) return null;

    const values = channel.data.map((dp) => dp.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const avg = values.reduce((sum, val) => sum + val, 0) / values.length;

    return {
      min,
      max,
      avg,
      count: channel.data.length,
    };
  }

  clearChannelData(channelId: string): void {
    const channel = this.channels.get(channelId);
    if (channel) {
      channel.data = [];
    }
  }

  clearAllData(): void {
    this.channels.forEach((channel) => {
      channel.data = [];
    });
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.emit('started');
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    this.emit('stopped');
  }

  isRunning(): boolean {
    return this.running;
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

  exportData(channelId: string, format: 'json' | 'csv' = 'json'): string {
    const channel = this.channels.get(channelId);
    if (!channel) return '';

    if (format === 'json') {
      return JSON.stringify(channel.data, null, 2);
    } else if (format === 'csv') {
      const header = 'timestamp,value,unit\n';
      const rows = channel.data.map((dp) => `${dp.timestamp},${dp.value},${dp.unit}`);
      return header + rows.join('\n');
    }

    return '';
  }

  importData(channelId: string, data: string, format: 'json' | 'csv' = 'json'): void {
    const channel = this.channels.get(channelId);
    if (!channel) return;

    try {
      if (format === 'json') {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) {
          parsed.forEach((dp: TelemetryDataPoint) => {
            channel.data.push(dp);
          });
        }
      } else if (format === 'csv') {
        const lines = data.split('\n');
        lines.slice(1).forEach((line) => {
          const [timestamp, value, unit] = line.split(',');
          if (timestamp && value) {
            channel.data.push({
              timestamp: parseInt(timestamp),
              value: parseFloat(value),
              unit: unit || channel.unit,
            });
          }
        });
      }
    } catch (error) {
      this.emit('error', { error, channelId });
    }
  }

  setConfig(config: Partial<TelemetryConfig>): void {
    this.config = { ...this.config, ...config };
  }

  getConfig(): TelemetryConfig {
    return { ...this.config };
  }

  getAllChannels(): TelemetryChannel[] {
    return Array.from(this.channels.values());
  }

  getEnabledChannels(): TelemetryChannel[] {
    return Array.from(this.channels.values()).filter((channel) => channel.enabled);
  }

  enableChannel(channelId: string): void {
    const channel = this.channels.get(channelId);
    if (channel) {
      channel.enabled = true;
    }
  }

  disableChannel(channelId: string): void {
    const channel = this.channels.get(channelId);
    if (channel) {
      channel.enabled = false;
    }
  }

  setAlertThresholds(channelId: string, thresholds: { low?: number; high?: number }): void {
    const channel = this.channels.get(channelId);
    if (channel) {
      channel.alertThresholds = thresholds;
    }
  }

  removeAlertThresholds(channelId: string): void {
    const channel = this.channels.get(channelId);
    if (channel) {
      channel.alertThresholds = undefined;
    }
  }
}

// Singleton instance
export const telemetryEngine = new TelemetryEngine({
  bufferSize: 1000,
  sampleRate: 100,
  enabled: true,
});

import {
    ComponentCategory,
    ComponentModel,
    ComponentType,
    PinType,
} from '@nexus/electronics-types';

// ============================================================================
// COMPONENT REGISTRY
// ============================================================================

class ComponentRegistry {
  private components: Map<string, ComponentModel> = new Map();

  register(component: ComponentModel): void {
    this.components.set(component.id, component);
  }

  get(id: string): ComponentModel | undefined {
    return this.components.get(id);
  }

  getByCategory(category: ComponentCategory): ComponentModel[] {
    return Array.from(this.components.values()).filter(
      (c) => c.category === category
    );
  }

  getByType(type: ComponentType): ComponentModel[] {
    return Array.from(this.components.values()).filter((c) => c.type === type);
  }

  all(): ComponentModel[] {
    return Array.from(this.components.values());
  }
}

export const registry = new ComponentRegistry();

// ============================================================================
// PASSIVE COMPONENTS
// ============================================================================

// Resistor
registry.register({
  id: 'resistor-1k',
  name: 'Resistor 1kΩ',
  category: ComponentCategory.PASSIVE,
  type: ComponentType.RESISTOR,
  pins: [
    {
      id: 'pin1',
      name: '1',
      type: PinType.BIDIRECTIONAL,
      position: { x: 0, y: 10 },
    },
    {
      id: 'pin2',
      name: '2',
      type: PinType.BIDIRECTIONAL,
      position: { x: 40, y: 10 },
    },
  ],
  parameters: {
    resistance: 1000,
    tolerance: 0.05,
    power: 0.25,
  },
  symbol: {
    width: 40,
    height: 20,
    elements: [
      {
        type: 'polyline',
        coordinates: [0, 10, 5, 10, 7, 5, 9, 15, 11, 5, 13, 15, 15, 5, 17, 15, 19, 5, 21, 15, 23, 5, 25, 15, 27, 5, 29, 15, 31, 5, 33, 15, 35, 10, 40, 10],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
    ],
  },
  behavioralModel: {
    type: 'resistor',
    equations: ['V = I * R'],
    nonlinear: false,
  },
});

// Capacitor
registry.register({
  id: 'capacitor-100n',
  name: 'Capacitor 100nF',
  category: ComponentCategory.PASSIVE,
  type: ComponentType.CAPACITOR,
  pins: [
    {
      id: 'pin1',
      name: '+',
      type: PinType.BIDIRECTIONAL,
      position: { x: 0, y: 10 },
    },
    {
      id: 'pin2',
      name: '-',
      type: PinType.BIDIRECTIONAL,
      position: { x: 40, y: 10 },
    },
  ],
  parameters: {
    capacitance: 100e-9,
    voltage: 50,
    tolerance: 0.1,
  },
  symbol: {
    width: 40,
    height: 20,
    elements: [
      {
        type: 'line',
        coordinates: [0, 10, 15, 10],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
      {
        type: 'line',
        coordinates: [15, 0, 15, 20],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
      {
        type: 'line',
        coordinates: [25, 0, 25, 20],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
      {
        type: 'line',
        coordinates: [25, 10, 40, 10],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
    ],
  },
  behavioralModel: {
    type: 'capacitor',
    equations: ['I = C * dV/dt'],
    nonlinear: false,
  },
});

// Inductor
registry.register({
  id: 'inductor-10u',
  name: 'Inductor 10μH',
  category: ComponentCategory.PASSIVE,
  type: ComponentType.INDUCTOR,
  pins: [
    {
      id: 'pin1',
      name: '1',
      type: PinType.BIDIRECTIONAL,
      position: { x: 0, y: 10 },
    },
    {
      id: 'pin2',
      name: '2',
      type: PinType.BIDIRECTIONAL,
      position: { x: 40, y: 10 },
    },
  ],
  parameters: {
    inductance: 10e-6,
    current: 1,
    tolerance: 0.1,
  },
  symbol: {
    width: 40,
    height: 20,
    elements: [
      {
        type: 'polyline',
        coordinates: [0, 10, 5, 10, 8, 5, 11, 15, 14, 5, 17, 15, 20, 5, 23, 15, 26, 5, 29, 15, 32, 5, 35, 10, 40, 10],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
    ],
  },
  behavioralModel: {
    type: 'inductor',
    equations: ['V = L * dI/dt'],
    nonlinear: false,
  },
});

// LED
registry.register({
  id: 'led-red',
  name: 'LED Red',
  category: ComponentCategory.SEMICONDUCTOR,
  type: ComponentType.LED,
  pins: [
    {
      id: 'anode',
      name: 'A',
      type: PinType.INPUT,
      position: { x: 0, y: 10 },
    },
    {
      id: 'cathode',
      name: 'K',
      type: PinType.OUTPUT,
      position: { x: 40, y: 10 },
    },
  ],
  parameters: {
    forwardVoltage: 2.0,
    forwardCurrent: 0.02,
    color: 'red',
  },
  symbol: {
    width: 40,
    height: 20,
    elements: [
      {
        type: 'polyline',
        coordinates: [0, 10, 15, 10, 20, 0, 20, 20, 25, 10, 40, 10],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
      {
        type: 'line',
        coordinates: [20, 0, 25, 5],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
      {
        type: 'line',
        coordinates: [20, 20, 25, 15],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
      {
        type: 'polyline',
        coordinates: [28, 3, 32, 7, 28, 7, 32, 3],
        style: { stroke: '#ff0000', strokeWidth: 2 },
      },
    ],
  },
  behavioralModel: {
    type: 'diode',
    equations: ['I = Is * (exp(Vd/(n*Vt)) - 1)'],
    nonlinear: true,
  },
});

// NPN Transistor (BJT)
registry.register({
  id: 'bjt-npn-2n3904',
  name: 'NPN Transistor 2N3904',
  category: ComponentCategory.SEMICONDUCTOR,
  type: ComponentType.BJT_NPN,
  pins: [
    {
      id: 'collector',
      name: 'C',
      type: PinType.BIDIRECTIONAL,
      position: { x: 20, y: 0 },
    },
    {
      id: 'base',
      name: 'B',
      type: PinType.INPUT,
      position: { x: 0, y: 20 },
    },
    {
      id: 'emitter',
      name: 'E',
      type: PinType.OUTPUT,
      position: { x: 20, y: 40 },
    },
  ],
  parameters: {
    hfe: 100,
    vce_sat: 0.2,
    vbe_on: 0.7,
    max_current: 0.2,
  },
  symbol: {
    width: 40,
    height: 40,
    elements: [
      {
        type: 'circle',
        coordinates: [20, 20, 20],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: 'transparent' },
      },
      {
        type: 'line',
        coordinates: [15, 5, 15, 35],
        style: { stroke: '#00f0ff', strokeWidth: 3 },
      },
      {
        type: 'line',
        coordinates: [15, 10, 25, 5],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
      {
        type: 'line',
        coordinates: [15, 30, 25, 35],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
      {
        type: 'line',
        coordinates: [0, 20, 15, 20],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
      {
        type: 'line',
        coordinates: [25, 5, 25, 0],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
      {
        type: 'line',
        coordinates: [25, 35, 25, 40],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
    ],
  },
  behavioralModel: {
    type: 'transistor',
    equations: ['Ic = hfe * Ib', 'Vce = Vcc - Ic * Rc'],
    nonlinear: true,
  },
});

// 555 Timer
registry.register({
  id: 'timer-555',
  name: '555 Timer',
  category: ComponentCategory.INTEGRATED_CIRCUIT,
  type: ComponentType.TIMER_555,
  pins: [
    { id: 'pin1', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 10 } },
    { id: 'pin2', name: 'TRIG', type: PinType.INPUT, position: { x: 0, y: 20 } },
    { id: 'pin3', name: 'OUT', type: PinType.OUTPUT, position: { x: 0, y: 30 } },
    { id: 'pin4', name: 'RESET', type: PinType.RESET, position: { x: 0, y: 40 } },
    { id: 'pin5', name: 'CV', type: PinType.ANALOG, position: { x: 0, y: 50 } },
    { id: 'pin6', name: 'THR', type: PinType.INPUT, position: { x: 0, y: 60 } },
    { id: 'pin7', name: 'DIS', type: PinType.OUTPUT, position: { x: 0, y: 70 } },
    { id: 'pin8', name: 'VCC', type: PinType.POWER, position: { x: 0, y: 80 } },
  ],
  parameters: {
    supplyVoltage: 5,
    outputCurrent: 0.2,
    frequency: 100000,
  },
  symbol: {
    width: 40,
    height: 80,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 80],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: 'transparent' },
      },
      {
        type: 'text',
        coordinates: [20, 40],
        style: { fontSize: 12, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: ['f = 1.44 / ((R1 + 2*R2) * C)'],
    nonlinear: true,
  },
});

// Op-Amp (741)
registry.register({
  id: 'opamp-741',
  name: 'Op-Amp 741',
  category: ComponentCategory.INTEGRATED_CIRCUIT,
  type: ComponentType.OP_AMP,
  pins: [
    { id: 'inverting', name: '-', type: PinType.INPUT, position: { x: 0, y: 15 } },
    { id: 'noninverting', name: '+', type: PinType.INPUT, position: { x: 0, y: 25 } },
    { id: 'vcc', name: 'V+', type: PinType.POWER, position: { x: 20, y: 0 } },
    { id: 'vee', name: 'V-', type: PinType.GROUND, position: { x: 20, y: 50 } },
    { id: 'output', name: 'OUT', type: PinType.OUTPUT, position: { x: 40, y: 20 } },
  ],
  parameters: {
    supplyVoltage: 15,
    gain: 100000,
    inputImpedance: 2000000,
    outputImpedance: 75,
  },
  symbol: {
    width: 40,
    height: 50,
    elements: [
      {
        type: 'polyline',
        coordinates: [0, 10, 30, 20, 0, 30],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
      {
        type: 'line',
        coordinates: [30, 20, 40, 20],
        style: { stroke: '#00f0ff', strokeWidth: 2 },
      },
      {
        type: 'text',
        coordinates: [15, 20],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: ['Vout = A * (V+ - V-)'],
    nonlinear: true,
  },
});

// ESP32
registry.register({
  id: 'esp32-dev',
  name: 'ESP32 Dev Module',
  category: ComponentCategory.MICROCONTROLLER,
  type: ComponentType.ESP32,
  pins: [
    { id: '3v3', name: '3V3', type: PinType.POWER, position: { x: 0, y: 5 } },
    { id: 'en', name: 'EN', type: PinType.RESET, position: { x: 0, y: 10 } },
    { id: 'vp', name: 'VP', type: PinType.INPUT, position: { x: 0, y: 15 } },
    { id: 'vn', name: 'VN', type: PinType.INPUT, position: { x: 0, y: 20 } },
    { id: 'io34', name: 'IO34', type: PinType.INPUT, position: { x: 0, y: 25 } },
    { id: 'io35', name: 'IO35', type: PinType.INPUT, position: { x: 0, y: 30 } },
    { id: 'io32', name: 'IO32', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 35 } },
    { id: 'io33', name: 'IO33', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 40 } },
    { id: 'io25', name: 'IO25', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 45 } },
    { id: 'io26', name: 'IO26', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 50 } },
    { id: 'io27', name: 'IO27', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 55 } },
    { id: 'io14', name: 'IO14', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 60 } },
    { id: 'io12', name: 'IO12', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 65 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 70 } },
    { id: 'io13', name: 'IO13', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 75 } },
    { id: 'sd2', name: 'SD2', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 80 } },
    { id: 'sd3', name: 'SD3', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 85 } },
    { id: 'cmd', name: 'CMD', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 90 } },
    { id: 'clk', name: 'CLK', type: PinType.CLOCK, position: { x: 0, y: 95 } },
    { id: 'sd0', name: 'SD0', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 100 } },
    { id: 'sd1', name: 'SD1', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 105 } },
    { id: 'io15', name: 'IO15', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 110 } },
    { id: 'io2', name: 'IO2', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 115 } },
    { id: 'io0', name: 'IO0', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 120 } },
    { id: 'io4', name: 'IO4', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 125 } },
    { id: 'io16', name: 'IO16', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 130 } },
    { id: 'io17', name: 'IO17', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 135 } },
    { id: 'io5', name: 'IO5', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 140 } },
    { id: 'io18', name: 'IO18', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 145 } },
    { id: 'io23', name: 'IO23', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 150 } },
    { id: 'vin', name: 'VIN', type: PinType.POWER, position: { x: 0, y: 155 } },
  ],
  parameters: {
    clockSpeed: 240000000,
    flashSize: 4194304,
    ramSize: 524288,
    wifi: true,
    bluetooth: true,
  },
  symbol: {
    width: 40,
    height: 160,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 160],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 80],
        style: { fontSize: 14, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// MPU6050 (IMU)
registry.register({
  id: 'mpu6050',
  name: 'MPU6050 IMU',
  category: ComponentCategory.SENSOR,
  type: ComponentType.MPU6050,
  pins: [
    { id: 'vcc', name: 'VCC', type: PinType.POWER, position: { x: 0, y: 10 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 20 } },
    { id: 'scl', name: 'SCL', type: PinType.SCL, position: { x: 0, y: 30 } },
    { id: 'sda', name: 'SDA', type: PinType.SDA, position: { x: 0, y: 40 } },
    { id: 'xda', name: 'XDA', type: PinType.SDA, position: { x: 0, y: 50 } },
    { id: 'xcl', name: 'XCL', type: PinType.SCL, position: { x: 0, y: 60 } },
    { id: 'ado', name: 'ADO', type: PinType.INPUT, position: { x: 0, y: 70 } },
    { id: 'int', name: 'INT', type: PinType.INT, position: { x: 0, y: 80 } },
  ],
  parameters: {
    voltage: 3.3,
    gyroRange: 2000,
    accelRange: 16,
    sampleRate: 1000,
  },
  symbol: {
    width: 40,
    height: 80,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 80],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 40],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// Arduino Uno
registry.register({
  id: 'arduino-uno',
  name: 'Arduino Uno',
  category: ComponentCategory.MICROCONTROLLER,
  type: ComponentType.ARDUINO_UNO,
  pins: [
    { id: 'reset', name: 'RESET', type: PinType.RESET, position: { x: 0, y: 5 } },
    { id: '3v3', name: '3V3', type: PinType.POWER, position: { x: 0, y: 10 } },
    { id: '5v', name: '5V', type: PinType.POWER, position: { x: 0, y: 15 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 20 } },
    { id: 'vin', name: 'VIN', type: PinType.POWER, position: { x: 0, y: 25 } },
    { id: 'a0', name: 'A0', type: PinType.ANALOG, position: { x: 0, y: 30 } },
    { id: 'a1', name: 'A1', type: PinType.ANALOG, position: { x: 0, y: 35 } },
    { id: 'a2', name: 'A2', type: PinType.ANALOG, position: { x: 0, y: 40 } },
    { id: 'a3', name: 'A3', type: PinType.ANALOG, position: { x: 0, y: 45 } },
    { id: 'a4', name: 'A4', type: PinType.SDA, position: { x: 0, y: 50 } },
    { id: 'a5', name: 'A5', type: PinType.SCL, position: { x: 0, y: 55 } },
    { id: 'd0', name: 'D0', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 60 } },
    { id: 'd1', name: 'D1', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 65 } },
    { id: 'd2', name: 'D2', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 70 } },
    { id: 'd3', name: 'D3', type: PinType.PWM, position: { x: 0, y: 75 } },
    { id: 'd4', name: 'D4', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 80 } },
    { id: 'd5', name: 'D5', type: PinType.PWM, position: { x: 0, y: 85 } },
    { id: 'd6', name: 'D6', type: PinType.PWM, position: { x: 0, y: 90 } },
    { id: 'd7', name: 'D7', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 95 } },
    { id: 'd8', name: 'D8', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 100 } },
    { id: 'd9', name: 'D9', type: PinType.PWM, position: { x: 0, y: 105 } },
    { id: 'd10', name: 'D10', type: PinType.PWM, position: { x: 0, y: 110 } },
    { id: 'd11', name: 'D11', type: PinType.PWM, position: { x: 0, y: 115 } },
    { id: 'd12', name: 'D12', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 120 } },
    { id: 'd13', name: 'D13', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 125 } },
  ],
  parameters: {
    clockSpeed: 16000000,
    flashSize: 32768,
    ramSize: 2048,
    analogInputs: 6,
    digitalPins: 14,
    pwmPins: 6,
  },
  symbol: {
    width: 40,
    height: 130,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 130],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 65],
        style: { fontSize: 14, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// Raspberry Pi 4
registry.register({
  id: 'raspberry-pi-4',
  name: 'Raspberry Pi 4',
  category: ComponentCategory.MICROCONTROLLER,
  type: ComponentType.RASPBERRY_PI,
  pins: [
    { id: '3v3_1', name: '3V3', type: PinType.POWER, position: { x: 0, y: 5 } },
    { id: 'sda1', name: 'SDA1', type: PinType.SDA, position: { x: 0, y: 10 } },
    { id: 'scl1', name: 'SCL1', type: PinType.SCL, position: { x: 0, y: 15 } },
    { id: 'gpio4', name: 'GPIO4', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 20 } },
    { id: 'gnd_1', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 25 } },
    { id: 'gpio17', name: 'GPIO17', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 30 } },
    { id: 'gpio27', name: 'GPIO27', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 35 } },
    { id: 'gpio22', name: 'GPIO22', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 40 } },
    { id: '3v3_2', name: '3V3', type: PinType.POWER, position: { x: 0, y: 45 } },
    { id: 'gpio10', name: 'MOSI', type: PinType.MOSI, position: { x: 0, y: 50 } },
    { id: 'gpio9', name: 'MISO', type: PinType.MISO, position: { x: 0, y: 55 } },
    { id: 'gpio11', name: 'SCLK', type: PinType.SCL, position: { x: 0, y: 60 } },
    { id: 'gnd_2', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 65 } },
    { id: 'txd0', name: 'TXD', type: PinType.TX, position: { x: 0, y: 70 } },
    { id: 'rxd0', name: 'RXD', type: PinType.RX, position: { x: 0, y: 75 } },
    { id: 'gpio18', name: 'GPIO18', type: PinType.PWM, position: { x: 0, y: 80 } },
    { id: 'gnd_3', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 85 } },
    { id: 'gpio23', name: 'GPIO23', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 90 } },
    { id: 'gpio24', name: 'GPIO24', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 95 } },
    { id: 'gnd_4', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 100 } },
    { id: 'gpio25', name: 'GPIO25', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 105 } },
    { id: 'gpio8', name: 'CE0', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 110 } },
    { id: 'gpio7', name: 'CE1', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 115 } },
  ],
  parameters: {
    clockSpeed: 1500000000,
    ramSize: 4294967296,
    gpioPins: 40,
    wifi: true,
    bluetooth: true,
    ethernet: true,
  },
  symbol: {
    width: 40,
    height: 120,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 120],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 60],
        style: { fontSize: 14, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// STM32F4
registry.register({
  id: 'stm32f4',
  name: 'STM32F4 Discovery',
  category: ComponentCategory.MICROCONTROLLER,
  type: ComponentType.STM32,
  pins: [
    { id: 'vdd', name: 'VDD', type: PinType.POWER, position: { x: 0, y: 5 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 10 } },
    { id: 'nrst', name: 'NRST', type: PinType.RESET, position: { x: 0, y: 15 } },
    { id: 'pa0', name: 'PA0', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 20 } },
    { id: 'pa1', name: 'PA1', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 25 } },
    { id: 'pa2', name: 'PA2', type: PinType.TX, position: { x: 0, y: 30 } },
    { id: 'pa3', name: 'PA3', type: PinType.RX, position: { x: 0, y: 35 } },
    { id: 'pa4', name: 'PA4', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 40 } },
    { id: 'pa5', name: 'PA5', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 45 } },
    { id: 'pa6', name: 'PA6', type: PinType.ANALOG, position: { x: 0, y: 50 } },
    { id: 'pa7', name: 'PA7', type: PinType.ANALOG, position: { x: 0, y: 55 } },
    { id: 'pb0', name: 'PB0', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 60 } },
    { id: 'pb1', name: 'PB1', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 65 } },
    { id: 'pb6', name: 'PB6', type: PinType.SCL, position: { x: 0, y: 70 } },
    { id: 'pb7', name: 'PB7', type: PinType.SDA, position: { x: 0, y: 75 } },
    { id: 'pb8', name: 'PB8', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 80 } },
    { id: 'pb9', name: 'PB9', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 85 } },
  ],
  parameters: {
    clockSpeed: 168000000,
    flashSize: 1048576,
    ramSize: 131072,
    gpioPins: 84,
    adcChannels: 16,
  },
  symbol: {
    width: 40,
    height: 90,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 90],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 45],
        style: { fontSize: 14, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// RP2040
registry.register({
  id: 'rp2040',
  name: 'RP2040',
  category: ComponentCategory.MICROCONTROLLER,
  type: ComponentType.RP2040,
  pins: [
    { id: 'gpio0', name: 'GPIO0', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 5 } },
    { id: 'gpio1', name: 'GPIO1', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 10 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 15 } },
    { id: 'gpio2', name: 'GPIO2', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 20 } },
    { id: 'gpio3', name: 'GPIO3', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 25 } },
    { id: 'gpio4', name: 'GPIO4', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 30 } },
    { id: 'gpio5', name: 'GPIO5', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 35 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 40 } },
    { id: 'gpio6', name: 'GPIO6', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 45 } },
    { id: 'gpio7', name: 'GPIO7', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 50 } },
    { id: 'gpio8', name: 'GPIO8', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 55 } },
    { id: 'gpio9', name: 'GPIO9', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 60 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 65 } },
    { id: 'gpio10', name: 'GPIO10', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 70 } },
    { id: 'gpio11', name: 'GPIO11', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 75 } },
    { id: 'gpio12', name: 'GPIO12', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 80 } },
    { id: 'gpio13', name: 'GPIO13', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 85 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 90 } },
    { id: 'gpio14', name: 'GPIO14', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 95 } },
    { id: 'gpio15', name: 'GPIO15', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 100 } },
    { id: 'run', name: 'RUN', type: PinType.RESET, position: { x: 0, y: 105 } },
    { id: '3v3', name: '3V3', type: PinType.POWER, position: { x: 0, y: 110 } },
  ],
  parameters: {
    clockSpeed: 133000000,
    flashSize: 0,
    ramSize: 264192,
    gpioPins: 30,
    pwmChannels: 16,
  },
  symbol: {
    width: 40,
    height: 115,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 115],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 57],
        style: { fontSize: 14, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// BMP280 (Pressure Sensor)
registry.register({
  id: 'bmp280',
  name: 'BMP280 Pressure Sensor',
  category: ComponentCategory.SENSOR,
  type: ComponentType.BMP280,
  pins: [
    { id: 'vcc', name: 'VCC', type: PinType.POWER, position: { x: 0, y: 10 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 20 } },
    { id: 'scl', name: 'SCL', type: PinType.SCL, position: { x: 0, y: 30 } },
    { id: 'sda', name: 'SDA', type: PinType.SDA, position: { x: 0, y: 40 } },
    { id: 'csb', name: 'CSB', type: PinType.INPUT, position: { x: 0, y: 50 } },
    { id: 'sdo', name: 'SDO', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 60 } },
  ],
  parameters: {
    voltage: 3.3,
    pressureRange: 30000,
    temperatureRange: -40,
    sampleRate: 100,
  },
  symbol: {
    width: 40,
    height: 70,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 70],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 35],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// DHT11 (Temperature/Humidity Sensor)
registry.register({
  id: 'dht11',
  name: 'DHT11 Temperature/Humidity Sensor',
  category: ComponentCategory.SENSOR,
  type: ComponentType.DHT11,
  pins: [
    { id: 'vcc', name: 'VCC', type: PinType.POWER, position: { x: 0, y: 10 } },
    { id: 'data', name: 'DATA', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 20 } },
    { id: 'nc', name: 'NC', type: PinType.INPUT, position: { x: 0, y: 30 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 40 } },
  ],
  parameters: {
    voltage: 3.3,
    temperatureRange: '0-50',
    humidityRange: '20-90',
    sampleRate: 1,
  },
  symbol: {
    width: 40,
    height: 50,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 50],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 25],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// DHT22 (Temperature/Humidity Sensor)
registry.register({
  id: 'dht22',
  name: 'DHT22 Temperature/Humidity Sensor',
  category: ComponentCategory.SENSOR,
  type: ComponentType.DHT22,
  pins: [
    { id: 'vcc', name: 'VCC', type: PinType.POWER, position: { x: 0, y: 10 } },
    { id: 'data', name: 'DATA', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 20 } },
    { id: 'nc', name: 'NC', type: PinType.INPUT, position: { x: 0, y: 30 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 40 } },
  ],
  parameters: {
    voltage: 3.3,
    temperatureRange: '-40-80',
    humidityRange: '0-100',
    sampleRate: 0.5,
  },
  symbol: {
    width: 40,
    height: 50,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 50],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 25],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// Ultrasonic Sensor (HC-SR04)
registry.register({
  id: 'hc-sr04',
  name: 'HC-SR04 Ultrasonic Sensor',
  category: ComponentCategory.SENSOR,
  type: ComponentType.ULTRASONIC,
  pins: [
    { id: 'vcc', name: 'VCC', type: PinType.POWER, position: { x: 0, y: 10 } },
    { id: 'trig', name: 'TRIG', type: PinType.OUTPUT, position: { x: 0, y: 20 } },
    { id: 'echo', name: 'ECHO', type: PinType.INPUT, position: { x: 0, y: 30 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 40 } },
  ],
  parameters: {
    voltage: 5,
    range: '2-400',
    frequency: 40000,
    resolution: 0.3,
  },
  symbol: {
    width: 40,
    height: 50,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 50],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 25],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// PIR Motion Sensor
registry.register({
  id: 'pir-motion',
  name: 'PIR Motion Sensor',
  category: ComponentCategory.SENSOR,
  type: ComponentType.PIR,
  pins: [
    { id: 'vcc', name: 'VCC', type: PinType.POWER, position: { x: 0, y: 10 } },
    { id: 'out', name: 'OUT', type: PinType.OUTPUT, position: { x: 0, y: 20 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 30 } },
    { id: 'delay', name: 'DELAY', type: PinType.INPUT, position: { x: 0, y: 40 } },
  ],
  parameters: {
    voltage: 5,
    detectionRange: '7m',
    detectionAngle: 110,
    delayTime: '0.3-18s',
  },
  symbol: {
    width: 40,
    height: 50,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 50],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 25],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// GPS Module
registry.register({
  id: 'gps-module',
  name: 'GPS Module',
  category: ComponentCategory.SENSOR,
  type: ComponentType.GPS,
  pins: [
    { id: 'vcc', name: 'VCC', type: PinType.POWER, position: { x: 0, y: 10 } },
    { id: 'rx', name: 'RX', type: PinType.RX, position: { x: 0, y: 20 } },
    { id: 'tx', name: 'TX', type: PinType.TX, position: { x: 0, y: 30 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 40 } },
    { id: 'pps', name: 'PPS', type: PinType.OUTPUT, position: { x: 0, y: 50 } },
  ],
  parameters: {
    voltage: 3.3,
    baudRate: 9600,
    channels: 12,
    updateRate: 10,
  },
  symbol: {
    width: 40,
    height: 60,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 60],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 30],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// RFID Module (RC522)
registry.register({
  id: 'rc522',
  name: 'RC522 RFID Module',
  category: ComponentCategory.SENSOR,
  type: ComponentType.RFID,
  pins: [
    { id: 'sda', name: 'SDA', type: PinType.SDA, position: { x: 0, y: 10 } },
    { id: 'sck', name: 'SCK', type: PinType.SCL, position: { x: 0, y: 20 } },
    { id: 'mosi', name: 'MOSI', type: PinType.MOSI, position: { x: 0, y: 30 } },
    { id: 'miso', name: 'MISO', type: PinType.MISO, position: { x: 0, y: 40 } },
    { id: 'irq', name: 'IRQ', type: PinType.INT, position: { x: 0, y: 50 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 60 } },
    { id: 'rst', name: 'RST', type: PinType.RESET, position: { x: 0, y: 70 } },
    { id: '3v3', name: '3V3', type: PinType.POWER, position: { x: 0, y: 80 } },
  ],
  parameters: {
    voltage: 3.3,
    frequency: 13.56,
    range: 50,
    protocol: 'ISO14443A',
  },
  symbol: {
    width: 40,
    height: 90,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 90],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 45],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// Current Sensor (ACS712)
registry.register({
  id: 'acs712',
  name: 'ACS712 Current Sensor',
  category: ComponentCategory.SENSOR,
  type: ComponentType.CURRENT_SENSOR,
  pins: [
    { id: 'vcc', name: 'VCC', type: PinType.POWER, position: { x: 0, y: 10 } },
    { id: 'out', name: 'OUT', type: PinType.ANALOG, position: { x: 0, y: 20 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 30 } },
    { id: 'ip+', name: 'IP+', type: PinType.INPUT, position: { x: 0, y: 40 } },
    { id: 'ip-', name: 'IP-', type: PinType.INPUT, position: { x: 0, y: 50 } },
  ],
  parameters: {
    voltage: 5,
    currentRange: 20,
    sensitivity: 100,
    bandwidth: 80000,
  },
  symbol: {
    width: 40,
    height: 60,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 60],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 30],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// Voltage Sensor
registry.register({
  id: 'voltage-sensor',
  name: 'Voltage Sensor Module',
  category: ComponentCategory.SENSOR,
  type: ComponentType.VOLTAGE_SENSOR,
  pins: [
    { id: 's', name: 'S', type: PinType.INPUT, position: { x: 0, y: 10 } },
    { id: '-', name: '-', type: PinType.GROUND, position: { x: 0, y: 20 } },
    { id: '+', name: '+', type: PinType.POWER, position: { x: 0, y: 30 } },
    { id: 'out', name: 'OUT', type: PinType.ANALOG, position: { x: 0, y: 40 } },
  ],
  parameters: {
    inputVoltage: 25,
    outputVoltage: 5,
    ratio: 5,
    resolution: 0.0049,
  },
  symbol: {
    width: 40,
    height: 50,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 50],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 25],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// Optical Sensor (Photoresistor)
registry.register({
  id: 'photoresistor',
  name: 'Photoresistor',
  category: ComponentCategory.SENSOR,
  type: ComponentType.OPTICAL_SENSOR,
  pins: [
    { id: 'a', name: 'A', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 10 } },
    { id: 'b', name: 'B', type: PinType.BIDIRECTIONAL, position: { x: 0, y: 20 } },
  ],
  parameters: {
    resistanceDark: 1000000,
    resistanceLight: 100,
    responseTime: 20,
  },
  symbol: {
    width: 40,
    height: 30,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 30],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 15],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'resistor',
    equations: ['R = f(light)'],
    nonlinear: true,
  },
});

// Thermal Sensor (MLX90614)
registry.register({
  id: 'mlx90614',
  name: 'MLX90614 Thermal Sensor',
  category: ComponentCategory.SENSOR,
  type: ComponentType.THERMAL_SENSOR,
  pins: [
    { id: 'vcc', name: 'VCC', type: PinType.POWER, position: { x: 0, y: 10 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 20 } },
    { id: 'scl', name: 'SCL', type: PinType.SCL, position: { x: 0, y: 30 } },
    { id: 'sda', name: 'SDA', type: PinType.SDA, position: { x: 0, y: 40 } },
  ],
  parameters: {
    voltage: 3.3,
    temperatureRange: '-70-380',
    accuracy: 0.5,
    fieldOfView: 35,
  },
  symbol: {
    width: 40,
    height: 50,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 50],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 25],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// Industrial Sensor (4-20mA)
registry.register({
  id: 'industrial-4-20ma',
  name: 'Industrial 4-20mA Sensor',
  category: ComponentCategory.SENSOR,
  type: ComponentType.INDUSTRIAL_SENSOR,
  pins: [
    { id: 'v+', name: 'V+', type: PinType.POWER, position: { x: 0, y: 10 } },
    { id: 'v-', name: 'V-', type: PinType.GROUND, position: { x: 0, y: 20 } },
    { id: 'i+', name: 'I+', type: PinType.OUTPUT, position: { x: 0, y: 30 } },
    { id: 'i-', name: 'I-', type: PinType.INPUT, position: { x: 0, y: 40 } },
  ],
  parameters: {
    voltage: 24,
    currentRange: '4-20',
    accuracy: 0.1,
    responseTime: 100,
  },
  symbol: {
    width: 40,
    height: 50,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 50],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 25],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: [],
    nonlinear: true,
  },
});

// ============================================================================
// ROBOTICS SYSTEMS
// ============================================================================

// Servo Motor (SG90)
registry.register({
  id: 'servo-sg90',
  name: 'SG90 Servo Motor',
  category: ComponentCategory.ROBOTICS,
  type: ComponentType.SERVO,
  pins: [
    { id: 'vcc', name: 'VCC', type: PinType.POWER, position: { x: 0, y: 10 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 20 } },
    { id: 'signal', name: 'SIGNAL', type: PinType.PWM, position: { x: 0, y: 30 } },
  ],
  parameters: {
    voltage: 5,
    current: 500,
    torque: 1.8,
    speed: 0.1,
    angleRange: '0-180',
  },
  symbol: {
    width: 40,
    height: 40,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 40],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 20],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: ['angle = f(pwm)'],
    nonlinear: true,
  },
});

// BLDC Motor
registry.register({
  id: 'bldc-motor',
  name: 'BLDC Motor',
  category: ComponentCategory.ROBOTICS,
  type: ComponentType.BLDC,
  pins: [
    { id: 'phase-a', name: 'PHASE_A', type: PinType.OUTPUT, position: { x: 0, y: 10 } },
    { id: 'phase-b', name: 'PHASE_B', type: PinType.OUTPUT, position: { x: 0, y: 20 } },
    { id: 'phase-c', name: 'PHASE_C', type: PinType.OUTPUT, position: { x: 0, y: 30 } },
    { id: 'hall-a', name: 'HALL_A', type: PinType.INPUT, position: { x: 0, y: 40 } },
    { id: 'hall-b', name: 'HALL_B', type: PinType.INPUT, position: { x: 0, y: 50 } },
    { id: 'hall-c', name: 'HALL_C', type: PinType.INPUT, position: { x: 0, y: 60 } },
  ],
  parameters: {
    voltage: 24,
    current: 5000,
    maxRpm: 10000,
    torque: 0.5,
    poles: 14,
  },
  symbol: {
    width: 40,
    height: 70,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 70],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 35],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: ['rpm = f(voltage, load)'],
    nonlinear: true,
  },
});

// Stepper Motor (NEMA 17)
registry.register({
  id: 'stepper-nema17',
  name: 'NEMA 17 Stepper Motor',
  category: ComponentCategory.ROBOTICS,
  type: ComponentType.STEPPER,
  pins: [
    { id: 'coil-a+', name: 'COIL_A+', type: PinType.OUTPUT, position: { x: 0, y: 10 } },
    { id: 'coil-a-', name: 'COIL_A-', type: PinType.OUTPUT, position: { x: 0, y: 20 } },
    { id: 'coil-b+', name: 'COIL_B+', type: PinType.OUTPUT, position: { x: 0, y: 30 } },
    { id: 'coil-b-', name: 'COIL_B-', type: PinType.OUTPUT, position: { x: 0, y: 40 } },
  ],
  parameters: {
    voltage: 12,
    current: 1700,
    stepsPerRev: 200,
    holdingTorque: 0.4,
    inductance: 2.8,
  },
  symbol: {
    width: 40,
    height: 50,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 50],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 25],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: ['position = f(steps)'],
    nonlinear: true,
  },
});

// Robotic Arm (6-DOF)
registry.register({
  id: 'robotic-arm-6dof',
  name: '6-DOF Robotic Arm',
  category: ComponentCategory.ROBOTICS,
  type: ComponentType.ROBOTIC_ARM,
  pins: [
    { id: 'base-servo', name: 'BASE_SERVO', type: PinType.PWM, position: { x: 0, y: 10 } },
    { id: 'shoulder-servo', name: 'SHOULDER_SERVO', type: PinType.PWM, position: { x: 0, y: 20 } },
    { id: 'elbow-servo', name: 'ELBOW_SERVO', type: PinType.PWM, position: { x: 0, y: 30 } },
    { id: 'wrist-pitch-servo', name: 'WRIST_PITCH_SERVO', type: PinType.PWM, position: { x: 0, y: 40 } },
    { id: 'wrist-roll-servo', name: 'WRIST_ROLL_SERVO', type: PinType.PWM, position: { x: 0, y: 50 } },
    { id: 'gripper-servo', name: 'GRIPPER_SERVO', type: PinType.PWM, position: { x: 0, y: 60 } },
    { id: 'vcc', name: 'VCC', type: PinType.POWER, position: { x: 0, y: 70 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 80 } },
  ],
  parameters: {
    voltage: 5,
    current: 3000,
    reach: 400,
    payload: 500,
    degreesOfFreedom: 6,
  },
  symbol: {
    width: 40,
    height: 90,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 90],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 45],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: ['position = f(angles)'],
    nonlinear: true,
  },
});

// Drone Controller
registry.register({
  id: 'drone-controller',
  name: 'Drone Flight Controller',
  category: ComponentCategory.ROBOTICS,
  type: ComponentType.DRONE,
  pins: [
    { id: 'motor1', name: 'MOTOR1', type: PinType.PWM, position: { x: 0, y: 10 } },
    { id: 'motor2', name: 'MOTOR2', type: PinType.PWM, position: { x: 0, y: 20 } },
    { id: 'motor3', name: 'MOTOR3', type: PinType.PWM, position: { x: 0, y: 30 } },
    { id: 'motor4', name: 'MOTOR4', type: PinType.PWM, position: { x: 0, y: 40 } },
    { id: 'rx-ppm', name: 'RX_PPM', type: PinType.INPUT, position: { x: 0, y: 50 } },
    { id: 'rx-sbus', name: 'RX_SBUS', type: PinType.INPUT, position: { x: 0, y: 60 } },
    { id: 'gps-tx', name: 'GPS_TX', type: PinType.TX, position: { x: 0, y: 70 } },
    { id: 'gps-rx', name: 'GPS_RX', type: PinType.RX, position: { x: 0, y: 80 } },
    { id: 'imu-sda', name: 'IMU_SDA', type: PinType.SDA, position: { x: 0, y: 90 } },
    { id: 'imu-scl', name: 'IMU_SCL', type: PinType.SCL, position: { x: 0, y: 100 } },
    { id: 'vcc', name: 'VCC', type: PinType.POWER, position: { x: 0, y: 110 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 120 } },
  ],
  parameters: {
    voltage: 5,
    current: 2000,
    maxMotors: 8,
    gyroRange: 2000,
    accelRange: 16,
    updateRate: 1000,
  },
  symbol: {
    width: 40,
    height: 130,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 130],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 65],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: ['motor_output = f(pid, sensors)'],
    nonlinear: true,
  },
});

// Rover Chassis
registry.register({
  id: 'rover-chassis',
  name: 'Rover Chassis',
  category: ComponentCategory.ROBOTICS,
  type: ComponentType.ROVER,
  pins: [
    { id: 'left-motor+', name: 'LEFT_MOTOR+', type: PinType.OUTPUT, position: { x: 0, y: 10 } },
    { id: 'left-motor-', name: 'LEFT_MOTOR-', type: PinType.OUTPUT, position: { x: 0, y: 20 } },
    { id: 'right-motor+', name: 'RIGHT_MOTOR+', type: PinType.OUTPUT, position: { x: 0, y: 30 } },
    { id: 'right-motor-', name: 'RIGHT_MOTOR-', type: PinType.OUTPUT, position: { x: 0, y: 40 } },
    { id: 'encoder-left-a', name: 'ENC_L_A', type: PinType.INPUT, position: { x: 0, y: 50 } },
    { id: 'encoder-left-b', name: 'ENC_L_B', type: PinType.INPUT, position: { x: 0, y: 60 } },
    { id: 'encoder-right-a', name: 'ENC_R_A', type: PinType.INPUT, position: { x: 0, y: 70 } },
    { id: 'encoder-right-b', name: 'ENC_R_B', type: PinType.INPUT, position: { x: 0, y: 80 } },
    { id: 'vcc', name: 'VCC', type: PinType.POWER, position: { x: 0, y: 90 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 100 } },
  ],
  parameters: {
    voltage: 12,
    current: 5000,
    maxSpeed: 2,
    weight: 5,
    wheelDiameter: 100,
    encoderResolution: 360,
  },
  symbol: {
    width: 40,
    height: 110,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 110],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 55],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: ['velocity = f(motor_voltage)'],
    nonlinear: true,
  },
});

// AGV Controller
registry.register({
  id: 'agv-controller',
  name: 'AGV Controller',
  category: ComponentCategory.ROBOTICS,
  type: ComponentType.AGV,
  pins: [
    { id: 'motor-left', name: 'MOTOR_LEFT', type: PinType.PWM, position: { x: 0, y: 10 } },
    { id: 'motor-right', name: 'MOTOR_RIGHT', type: PinType.PWM, position: { x: 0, y: 20 } },
    { id: 'lidar-tx', name: 'LIDAR_TX', type: PinType.TX, position: { x: 0, y: 30 } },
    { id: 'lidar-rx', name: 'LIDAR_RX', type: PinType.RX, position: { x: 0, y: 40 } },
    { id: 'imu-sda', name: 'IMU_SDA', type: PinType.SDA, position: { x: 0, y: 50 } },
    { id: 'imu-scl', name: 'IMU_SCL', type: PinType.SCL, position: { x: 0, y: 60 } },
    { id: 'emergency-stop', name: 'E_STOP', type: PinType.INPUT, position: { x: 0, y: 70 } },
    { id: 'vcc', name: 'VCC', type: PinType.POWER, position: { x: 0, y: 80 } },
    { id: 'gnd', name: 'GND', type: PinType.GROUND, position: { x: 0, y: 90 } },
  ],
  parameters: {
    voltage: 24,
    current: 10000,
    maxLoad: 100,
    navigationMode: 'SLAM',
    safetySystems: true,
  },
  symbol: {
    width: 40,
    height: 100,
    elements: [
      {
        type: 'rect',
        coordinates: [0, 0, 40, 100],
        style: { stroke: '#00f0ff', strokeWidth: 2, fill: '#0b132b' },
      },
      {
        type: 'text',
        coordinates: [20, 50],
        style: { fontSize: 10, fill: '#00f0ff' },
      },
    ],
  },
  behavioralModel: {
    type: 'ic',
    equations: ['path = f(sensors, map)'],
    nonlinear: true,
  },
});

// Export registry
export default registry;

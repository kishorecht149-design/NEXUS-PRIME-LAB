// Core Electronics Types for NEXUS LAB

// ============================================================================
// COMPONENT CATEGORIES
// ============================================================================

export enum ComponentCategory {
  PASSIVE = 'passive',
  SEMICONDUCTOR = 'semiconductor',
  INTEGRATED_CIRCUIT = 'integrated_circuit',
  MICROCONTROLLER = 'microcontroller',
  SENSOR = 'sensor',
  COMMUNICATION = 'communication',
  POWER = 'power',
  MECHANICAL = 'mechanical',
  ROBOTICS = 'robotics',
  INDUSTRIAL = 'industrial',
  IOT = 'iot',
}

export enum ComponentType {
  // Passive Components
  RESISTOR = 'resistor',
  CAPACITOR = 'capacitor',
  INDUCTOR = 'inductor',
  TRANSFORMER = 'transformer',
  POTENTIOMETER = 'potentiometer',
  RELAY = 'relay',
  FUSE = 'fuse',
  CRYSTAL = 'crystal',

  // Semiconductor Components
  DIODE = 'diode',
  ZENER_DIODE = 'zener_diode',
  LED = 'led',
  BJT_NPN = 'bjt_npn',
  BJT_PNP = 'bjt_pnp',
  MOSFET_N = 'mosfet_n',
  MOSFET_P = 'mosfet_p',
  TRIAC = 'triac',
  SCR = 'scr',
  OPTOCOUPLER = 'optocoupler',

  // Integrated Circuits
  TIMER_555 = 'timer_555',
  OP_AMP = 'op_amp',
  COMPARATOR = 'comparator',
  ADC = 'adc',
  DAC = 'dac',
  LOGIC_AND = 'logic_and',
  LOGIC_OR = 'logic_or',
  LOGIC_NOT = 'logic_not',
  LOGIC_NAND = 'logic_nand',
  LOGIC_NOR = 'logic_nor',
  LOGIC_XOR = 'logic_xor',
  LOGIC_XNOR = 'logic_xnor',
  SHIFT_REGISTER = 'shift_register',
  MULTIPLEXER = 'multiplexer',
  DEMULTIPLEXER = 'demultiplexer',
  COUNTER = 'counter',
  EEPROM = 'eeprom',
  SRAM = 'sram',
  RTC = 'rtc',
  MOTOR_DRIVER = 'motor_driver',
  RF_MODULE = 'rf_module',

  // Microcontrollers
  ESP32 = 'esp32',
  ESP8266 = 'esp8266',
  STM32 = 'stm32',
  ARDUINO_UNO = 'arduino_uno',
  ARDUINO_NANO = 'arduino_nano',
  ARDUINO_MEGA = 'arduino_mega',
  RASPBERRY_PI = 'raspberry_pi',
  JETSON_NANO = 'jetson_nano',
  RP2040 = 'rp2040',
  AVR = 'avr',
  ARM_CORTEX = 'arm_cortex',
  PIC = 'pic',
  BEAGLEBONE = 'beaglebone',
  ORANGE_PI = 'orange_pi',

  // Sensors
  MPU6050 = 'mpu6050',
  BMP280 = 'bmp280',
  DHT11 = 'dht11',
  DHT22 = 'dht22',
  ULTRASONIC = 'ultrasonic',
  PIR = 'pir',
  LDR = 'ldr',
  GAS_SENSOR = 'gas_sensor',
  GPS = 'gps',
  RFID = 'rfid',
  IMU = 'imu',
  TEMPERATURE_SENSOR = 'temperature_sensor',
  PRESSURE_SENSOR = 'pressure_sensor',
  HUMIDITY_SENSOR = 'humidity_sensor',
  VIBRATION_SENSOR = 'vibration_sensor',
  TOF_SENSOR = 'tof_sensor',
  LIDAR = 'lidar',
  CAMERA = 'camera',
  BME280 = 'bme280',
  CURRENT_SENSOR = 'current_sensor',
  VOLTAGE_SENSOR = 'voltage_sensor',
  OPTICAL_SENSOR = 'optical_sensor',
  THERMAL_SENSOR = 'thermal_sensor',
  INDUSTRIAL_SENSOR = 'industrial_sensor',

  // Communication
  UART_MODULE = 'uart_module',
  I2C_MODULE = 'i2c_module',
  SPI_MODULE = 'spi_module',
  CAN_MODULE = 'can_module',
  MODBUS_MODULE = 'modbus_module',
  MQTT_MODULE = 'mqtt_module',
  BLE_MODULE = 'ble_module',
  ZIGBEE_MODULE = 'zigbee_module',
  WIFI_MODULE = 'wifi_module',
  LORA_MODULE = 'lora_module',
  ETHERNET_MODULE = 'ethernet_module',
  WEBSOCKET_MODULE = 'websocket_module',

  // Power
  VOLTAGE_REGULATOR = 'voltage_regulator',
  BATTERY = 'battery',
  SOLAR_PANEL = 'solar_panel',
  POWER_SUPPLY = 'power_supply',

  // Mechanical
  SERVO = 'servo',
  STEPPER = 'stepper',
  DC_MOTOR = 'dc_motor',
  SWITCH = 'switch',
  BUTTON = 'button',
  ENCODER = 'encoder',

  // Robotics
  ROBOTIC_ARM = 'robotic_arm',
  DRONE = 'drone',
  ROVER = 'rover',
  AGV = 'agv',
  BLDC = 'bldc',

  // Industrial/IoT
  PLC = 'plc',
  SCADA = 'scada',
  SMART_FACTORY = 'smart_factory',
  SMART_AGRICULTURE = 'smart_agriculture',
  SMART_HOME = 'smart_home',
  EDGE_AI = 'edge_ai',
  REMOTE_TELEMETRY = 'remote_telemetry',
  DISTRIBUTED_SENSOR = 'distributed_sensor',
}

// ============================================================================
// PIN DEFINITIONS
// ============================================================================

export enum PinType {
  INPUT = 'input',
  OUTPUT = 'output',
  BIDIRECTIONAL = 'bidirectional',
  POWER = 'power',
  GROUND = 'ground',
  ANALOG = 'analog',
  PWM = 'pwm',
  CLOCK = 'clock',
  RESET = 'reset',
  ENABLE = 'enable',
  CS = 'cs', // Chip Select
  MOSI = 'mosi',
  MISO = 'miso',
  SCK = 'sck',
  SDA = 'sda',
  SCL = 'scl',
  TX = 'tx',
  RX = 'rx',
  INT = 'int', // Interrupt
  ADC = 'adc', // Analog to Digital Converter
  DAC = 'dac', // Digital to Analog Converter
  VREF = 'vref', // Voltage Reference
  VCC = 'vcc', // Power Supply
  VDD = 'vdd', // Power Supply
  VSS = 'vss', // Ground
  AGND = 'agnd', // Analog Ground
  DGND = 'dgnd', // Digital Ground
  CAN_H = 'can_h',
  CAN_L = 'can_l',
  USB_DP = 'usb_dp', // USB Data Plus
  USB_DM = 'usb_dm', // USB Data Minus
  USB_VBUS = 'usb_vbus', // USB Bus Power
  SWDIO = 'swdio', // Serial Wire Debug I/O
  SWCLK = 'swclk', // Serial Wire Clock
  JTAG_TCK = 'jtag_tck',
  JTAG_TMS = 'jtag_tms',
  JTAG_TDI = 'jtag_tdi',
  JTAG_TDO = 'jtag_tdo',
}

export interface Pin {
  id: string;
  name: string;
  type: PinType;
  position: { x: number; y: number };
  defaultState?: PinState;
  // Universal Pin System properties
  voltageLevel?: number; // Operating voltage level (e.g., 3.3V, 5V)
  currentCapacity?: number; // Maximum current capacity in mA
  pullUp?: boolean; // Internal pull-up resistor
  pullDown?: boolean; // Internal pull-down resistor
  alternateFunctions?: string[]; // Alternate pin functions (e.g., GPIO, PWM, ADC)
  communicationProtocol?: string; // Communication protocol if applicable (e.g., I2C, SPI)
  interruptCapable?: boolean; // Can generate interrupts
  pwmCapable?: boolean; // Can output PWM
  adcCapable?: boolean; // Can read analog values
  dacCapable?: boolean; // Can output analog values
}

export interface PinState {
  voltage: number;
  current: number;
  logicLevel?: 0 | 1 | 'Z'; // Z = high impedance
}

// ============================================================================
// COMPONENT MODELS
// ============================================================================

export interface ComponentParameters {
  [key: string]: number | string | boolean;
}

export interface ComponentModel {
  // Universal ID system
  id: string;
  universalId?: string; // Globally unique identifier (UUID)

  // Basic identification
  name: string;
  description?: string;
  category: ComponentCategory;
  type: ComponentType;

  // Manufacturer information
  manufacturer?: string;
  partNumber?: string;
  datasheetUrl?: string;

  // Pin definitions with universal pin system
  pins: Pin[];

  // Electrical specifications
  electricalSpecs?: ElectricalSpecs;

  // Communication specifications
  communicationSpecs?: CommunicationSpecs;

  // Thermal specifications
  thermalSpecs?: ThermalSpecs;

  // Component parameters
  parameters: ComponentParameters;

  // Symbol definition (engineering mode)
  symbol: SymbolDefinition;

  // Visual assets (hyper-real mode)
  visualAssets?: VisualAssets;

  // Thumbnail assets
  thumbnail?: string;

  // Footprint definition
  footprint?: FootprintDefinition;

  // SPICE model for simulation
  spiceModel?: string;

  // Behavioral model
  behavioralModel?: BehavioralModel;

  // Simulation hooks
  simulationHooks?: SimulationHooks;

  // Telemetry hooks
  telemetryHooks?: TelemetryHooks;

  // Metadata
  metadata?: ComponentMetadata;
}

export interface SymbolDefinition {
  width: number;
  height: number;
  elements: SymbolElement[];
}

export interface SymbolElement {
  type: 'line' | 'rect' | 'circle' | 'text' | 'polyline';
  coordinates: number[];
  style?: {
    stroke?: string;
    strokeWidth?: number;
    fill?: string;
    fontSize?: number;
  };
}

export interface FootprintDefinition {
  pads: Pad[];
  dimensions: { width: number; height: number };
}

export interface Pad {
  id: string;
  position: { x: number; y: number };
  shape: 'circle' | 'rect' | 'oval';
  size: number;
}

// ============================================================================
// UNIFIED COMPONENT DATA MODEL - ADDITIONAL INTERFACES
// ============================================================================

export interface ElectricalSpecs {
  operatingVoltage?: number;
  operatingVoltageRange?: { min: number; max: number };
  currentConsumption?: number;
  powerConsumption?: number;
  inputImpedance?: number;
  outputImpedance?: number;
  maxCurrent?: number;
  maxPower?: number;
  leakageCurrent?: number;
  capacitance?: number;
  inductance?: number;
  resistance?: number;
}

export interface CommunicationSpecs {
  protocols?: string[]; // e.g., ['I2C', 'SPI', 'UART']
  i2cAddress?: number;
  spiMode?: number;
  baudRate?: number;
  dataRate?: number;
  busWidth?: number;
  clockSpeed?: number;
  wireless?: boolean;
  frequency?: number; // For wireless protocols
  range?: number; // For wireless protocols
}

export interface ThermalSpecs {
  operatingTemperatureRange?: { min: number; max: number };
  storageTemperatureRange?: { min: number; max: number };
  thermalResistance?: number; // Junction-to-ambient
  powerDissipation?: number;
  heatSinkRequired?: boolean;
  junctionTemperature?: number;
}

export interface VisualAssets {
  modelUrl?: string; // 3D model URL (GLB/GLTF)
  modelFormat?: string; // e.g., 'glb', 'gltf', 'obj'
  textureUrl?: string;
  thumbnailUrl?: string;
  previewImage?: string;
  scale?: { x: number; y: number; z: number };
  rotation?: { x: number; y: number; z: number };
  position?: { x: number; y: number; z: number };
}

export interface SimulationHooks {
  onInitialize?: () => void;
  onUpdate?: (deltaTime: number) => void;
  onConnect?: (pinId: string) => void;
  onDisconnect?: (pinId: string) => void;
  onSignalChange?: (pinId: string, value: number) => void;
  customBehavior?: (context: any) => any;
}

export interface TelemetryHooks {
  onTelemetryData?: (data: any) => void;
  onMeasurement?: (pinId: string, value: number) => void;
  onStateChange?: (state: any) => void;
  onError?: (error: Error) => void;
  customTelemetry?: (context: any) => any;
}

export interface ComponentMetadata {
  source?: string; // e.g., 'KiCad', 'SnapEDA', 'EasyEDA', 'Custom'
  version?: string;
  author?: string;
  license?: string;
  tags?: string[];
  createdAt?: string;
  updatedAt?: string;
  verified?: boolean;
  rating?: number;
  downloads?: number;
  documentation?: string;
  examples?: string[];
}

export interface BehavioralModel {
  type: 'resistor' | 'capacitor' | 'inductor' | 'diode' | 'transistor' | 'ic';
  equations: string[];
  nonlinear?: boolean;
}

// ============================================================================
// CIRCUIT GRAPH
// ============================================================================

export interface Vector2 {
  x: number;
  y: number;
}

export interface CircuitNode {
  id: string;
  componentId: string;
  pinId: string;
  position: Vector2;
  voltage: number;
  current: number;
}

export interface CircuitEdge {
  id: string;
  fromNode: string;
  toNode: string;
  resistance: number;
  inductance: number;
  capacitance: number;
  wirePath?: Vector2[];
}

export interface Net {
  id: string;
  nodes: string[];
  voltage: number;
  isGround: boolean;
  isPower: boolean;
  name?: string;
}

export interface PowerRail {
  id: string;
  voltage: number;
  nodes: string[];
  type: 'vcc' | 'vdd' | 'vss' | 'vee';
}

export interface CircuitGraph {
  nodes: CircuitNode[];
  edges: CircuitEdge[];
  nets: Net[];
  groundNode: string;
  powerRails: PowerRail[];
}

// ============================================================================
// SIMULATION STATE
// ============================================================================

export enum SimulationMode {
  DC = 'dc',
  AC = 'ac',
  TRANSIENT = 'transient',
  DIGITAL = 'digital',
}

export interface SimulationState {
  mode: SimulationMode;
  time: number;
  timestep: number;
  running: boolean;
  nodes: Map<string, PinState>;
  nets: Map<string, number>;
}

export interface SimulationResult {
  timestamp: number;
  nodeVoltages: Map<string, number>;
  nodeCurrents: Map<string, number>;
  netVoltages: Map<string, number>;
}

// ============================================================================
// ERC/DRC ERRORS
// ============================================================================

export enum ErrorSeverity {
  ERROR = 'error',
  WARNING = 'warning',
  INFO = 'info',
}

export enum ErrorType {
  UNCONNECTED_PIN = 'unconnected_pin',
  SHORT_CIRCUIT = 'short_circuit',
  OPEN_CIRCUIT = 'open_circuit',
  POWER_GROUND_CONFLICT = 'power_ground_conflict',
  FLOATING_NET = 'floating_net',
  INPUT_CONFLICT = 'input_conflict',
  OUTPUT_CONFLICT = 'output_conflict',
  BIDIRECTIONAL_CONFLICT = 'bidirectional_conflict',
  MINIMUM_TRACE_WIDTH = 'minimum_trace_width',
  MINIMUM_CLEARANCE = 'minimum_clearance',
  VIA_SPACING = 'via_spacing',
  COMPONENT_PLACEMENT = 'component_placement',
}

export interface DesignError {
  id: string;
  type: ErrorType;
  severity: ErrorSeverity;
  message: string;
  location?: {
    componentId?: string;
    pinId?: string;
    netId?: string;
    position?: Vector2;
  };
  suggestedFix?: string;
}

// ============================================================================
// SIGNAL VISUALIZATION
// ============================================================================

export interface SignalChannel {
  id: string;
  name: string;
  color: string;
  data: SignalDataPoint[];
  enabled: boolean;
}

export interface SignalDataPoint {
  time: number;
  value: number;
}

export interface OscilloscopeSettings {
  timebase: number; // seconds per division
  voltageScale: number; // volts per division
  triggerLevel: number;
  triggerEdge: 'rising' | 'falling';
  channels: SignalChannel[];
}

export interface Measurement {
  type: 'vpp' | 'vmax' | 'vmin' | 'vrms' | 'frequency' | 'period' | 'duty_cycle';
  value: number;
  unit: string;
}

// ============================================================================
// WORKSPACE STATE
// ============================================================================

export interface ElectronicsWorkspace {
  id: string;
  name: string;
  circuit: CircuitGraph;
  components: Map<string, ComponentModel>;
  simulation: SimulationState;
  errors: DesignError[];
  oscilloscope: OscilloscopeSettings;
  selectedComponent?: string;
  selectedNet?: string;
  clipboard?: any[];
  undoStack: any[];
  redoStack: any[];
}

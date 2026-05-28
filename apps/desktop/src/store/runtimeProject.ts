'use client';

import type { RuntimeProjectInput } from '@nexus/types';

export const defaultRuntimeProjectPath = '/Users/kishore/Documents/Celeby/Nexus/.nexus/runtime-project.json';

export const bootstrapRuntimeProject: RuntimeProjectInput = {
  name: 'NEXUS Lab Control Board',
  metadata: {
    domain: 'embedded-control',
    revision: 'A2',
    workspace: 'pcb-lab',
  },
  schematicComponents: [
    {
      id: 'U1',
      symbolId: 'esp32-devkit-v1',
      symbolName: 'ESP32 DevKit V1',
      sheetPath: '/',
      pins: [
        { id: 'pwr-3v3', name: '3V3', pinType: 'power', net: 'VCC_3V3' },
        { id: 'gnd', name: 'GND', pinType: 'ground', net: 'GND' },
        { id: 'gpio21', name: 'GPIO21', pinType: 'output', net: 'I2C_SDA' },
        { id: 'gpio22', name: 'GPIO22', pinType: 'output', net: 'I2C_SCL' },
        { id: 'gpio18', name: 'GPIO18', pinType: 'output', net: 'MOTOR_IN1' },
        { id: 'gpio19', name: 'GPIO19', pinType: 'output', net: 'MOTOR_IN2' },
        { id: 'gpio23', name: 'GPIO23', pinType: 'output', net: 'SERVO_PWM' },
      ],
    },
    {
      id: 'U2',
      symbolId: 'mpu6050',
      symbolName: 'MPU6050',
      sheetPath: '/',
      pins: [
        { id: 'vcc', name: 'VCC', pinType: 'power', net: 'VCC_3V3' },
        { id: 'gnd', name: 'GND', pinType: 'ground', net: 'GND' },
        { id: 'sda', name: 'SDA', pinType: 'input', net: 'I2C_SDA' },
        { id: 'scl', name: 'SCL', pinType: 'input', net: 'I2C_SCL' },
      ],
    },
    {
      id: 'U3',
      symbolId: 'l298n',
      symbolName: 'L298N Motor Driver',
      sheetPath: '/',
      pins: [
        { id: 'vin', name: 'VIN', pinType: 'power', net: 'VIN_5V' },
        { id: 'gnd', name: 'GND', pinType: 'ground', net: 'GND' },
        { id: 'in1', name: 'IN1', pinType: 'input', net: 'MOTOR_IN1' },
        { id: 'in2', name: 'IN2', pinType: 'input', net: 'MOTOR_IN2' },
      ],
    },
    {
      id: 'U4',
      symbolId: 'sg90-servo',
      symbolName: 'SG90 Servo',
      sheetPath: '/',
      pins: [
        { id: 'vcc', name: 'VCC', pinType: 'power', net: 'VIN_5V' },
        { id: 'gnd', name: 'GND', pinType: 'ground', net: 'GND' },
        { id: 'sig', name: 'SIG', pinType: 'input', net: 'SERVO_PWM' },
      ],
    },
  ],
  pcbTraces: [
    {
      id: 'trace-vcc-3v3',
      net: 'VCC_3V3',
      layer: 'F.Cu',
      widthMm: 0.4,
      points: [
        { x: 14, y: 18 },
        { x: 28, y: 18 },
        { x: 44, y: 18 },
      ],
    },
    {
      id: 'trace-i2c-sda',
      net: 'I2C_SDA',
      layer: 'F.Cu',
      widthMm: 0.25,
      points: [
        { x: 20, y: 28 },
        { x: 36, y: 28 },
        { x: 50, y: 28 },
      ],
    },
    {
      id: 'trace-i2c-scl',
      net: 'I2C_SCL',
      layer: 'F.Cu',
      widthMm: 0.25,
      points: [
        { x: 20, y: 34 },
        { x: 36, y: 34 },
        { x: 50, y: 34 },
      ],
    },
    {
      id: 'trace-motor-in1',
      net: 'MOTOR_IN1',
      layer: 'F.Cu',
      widthMm: 0.35,
      points: [
        { x: 26, y: 44 },
        { x: 44, y: 44 },
        { x: 64, y: 44 },
      ],
    },
    {
      id: 'trace-motor-in2',
      net: 'MOTOR_IN2',
      layer: 'F.Cu',
      widthMm: 0.35,
      points: [
        { x: 26, y: 50 },
        { x: 44, y: 50 },
        { x: 64, y: 50 },
      ],
    },
    {
      id: 'trace-vin-5v',
      net: 'VIN_5V',
      layer: 'F.Cu',
      widthMm: 0.5,
      points: [
        { x: 18, y: 58 },
        { x: 42, y: 58 },
        { x: 70, y: 58 },
      ],
    },
    {
      id: 'trace-servo-pwm',
      net: 'SERVO_PWM',
      layer: 'F.Cu',
      widthMm: 0.25,
      points: [
        { x: 26, y: 66 },
        { x: 48, y: 66 },
        { x: 72, y: 66 },
      ],
    },
  ],
  pcbWidthMm: 96,
  pcbHeightMm: 76,
  minTraceWidthMm: 0.2,
  minClearanceMm: 0.2,
  minEdgeClearanceMm: 0.3,
};

function pinRole(pinType) {
  if (!pinType) return "passive";
  return String(pinType).toLowerCase();
}

function segmentDistance(a1, a2, b1, b2) {
  const candidates = [
    pointToSegmentDistance(a1, b1, b2),
    pointToSegmentDistance(a2, b1, b2),
    pointToSegmentDistance(b1, a1, a2),
    pointToSegmentDistance(b2, a1, a2),
  ];
  return Math.min(...candidates);
}

function pointToSegmentDistance(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) {
    return Math.hypot(p.x - a.x, p.y - a.y);
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  const px = a.x + t * dx;
  const py = a.y + t * dy;
  return Math.hypot(p.x - px, p.y - py);
}

function minimumTraceWidth(traces) {
  return traces.reduce((min, trace) => Math.min(min, trace.width), Number.POSITIVE_INFINITY);
}

function totalTraceLength(traces) {
  return traces.reduce((sum, trace) => {
    let length = 0;
    for (let i = 1; i < trace.points.length; i += 1) {
      const prev = trace.points[i - 1];
      const next = trace.points[i];
      if (prev && next) {
        length += Math.hypot(next.x - prev.x, next.y - prev.y);
      }
    }
    return sum + length;
  }, 0);
}

export function runERC(project) {
  const issues = [];
  const netMap = new Map();

  for (const component of project.schematic.components) {
    for (const pin of component.pins) {
      if (!pin.net) {
        issues.push({
          severity: "warning",
          code: "ERC-001",
          message: `${component.id}.${pin.name} is unconnected`,
        });
        continue;
      }
      if (!netMap.has(pin.net)) {
        netMap.set(pin.net, []);
      }
      netMap.get(pin.net).push({ componentId: component.id, pinName: pin.name, type: pinRole(pin.type) });
    }
  }

  for (const [netName, pins] of netMap) {
    const powerPins = pins.filter((pin) => pin.type === "power");
    const groundPins = pins.filter((pin) => pin.type === "ground");
    const outputs = pins.filter((pin) => pin.type === "output");

    if (powerPins.length > 0 && groundPins.length > 0) {
      issues.push({
        severity: "error",
        code: "ERC-010",
        message: `${netName} contains both power and ground references`,
      });
    }

    if (outputs.length > 1) {
      issues.push({
        severity: "error",
        code: "ERC-020",
        message: `${netName} is driven by multiple outputs (${outputs.map((pin) => `${pin.componentId}.${pin.pinName}`).join(", ")})`,
      });
    }

    if (pins.length < 2) {
      issues.push({
        severity: "warning",
        code: "ERC-030",
        message: `${netName} is floating with only one connection`,
      });
    }
  }

  return {
    issues,
    netCount: netMap.size,
    componentCount: project.schematic.components.length,
  };
}

export function runDRC(project) {
  const { board } = project;
  const issues = [];
  const tracePairs = [];

  if (minimumTraceWidth(board.traces) < board.minTraceWidthMm) {
    issues.push({
      severity: "error",
      code: "DRC-001",
      message: `Trace width below ${board.minTraceWidthMm.toFixed(2)} mm minimum`,
    });
  }

  for (let i = 0; i < board.traces.length; i += 1) {
    const traceA = board.traces[i];
    if (!traceA) continue;

    for (const point of traceA.points) {
      const edgeClearance = Math.min(point.x, point.y, board.widthMm - point.x, board.heightMm - point.y);
      if (edgeClearance < board.minEdgeClearanceMm) {
        issues.push({
          severity: "error",
          code: "DRC-002",
          message: `${traceA.id} violates edge clearance at ${edgeClearance.toFixed(3)} mm`,
        });
      }
    }

    for (let j = i + 1; j < board.traces.length; j += 1) {
      const traceB = board.traces[j];
      if (!traceB || traceA.layer !== traceB.layer || traceA.net === traceB.net) continue;
      for (let a = 1; a < traceA.points.length; a += 1) {
        for (let b = 1; b < traceB.points.length; b += 1) {
          const dist = segmentDistance(traceA.points[a - 1], traceA.points[a], traceB.points[b - 1], traceB.points[b]);
          tracePairs.push(dist);
          if (dist < board.minClearanceMm) {
            issues.push({
              severity: "error",
              code: "DRC-003",
              message: `${traceA.id} to ${traceB.id} clearance ${dist.toFixed(3)} mm below ${board.minClearanceMm.toFixed(2)} mm`,
            });
          }
        }
      }
    }
  }

  const routedNets = new Set(board.traces.map((trace) => trace.net));
  const requiredNets = new Set(project.schematic.components.flatMap((component) => component.pins.map((pin) => pin.net)).filter(Boolean));
  const unroutedNets = [...requiredNets].filter((net) => !routedNets.has(net) && net !== "GND");

  return {
    issues,
    unroutedNets,
    stats: {
      boardAreaMm2: board.widthMm * board.heightMm,
      traceLengthMm: totalTraceLength(board.traces),
      minimumClearanceMm: tracePairs.length > 0 ? Math.min(...tracePairs) : Number.POSITIVE_INFINITY,
      routedNetCount: routedNets.size,
      layerCount: board.layers.length,
    },
  };
}

export function solvePowerTree(project) {
  const batteryVoltage = project.telemetry.batteryVoltageV;
  const dividerTopOhm = 10000;
  const dividerBottomOhm = 10000;
  const dividerCurrentA = batteryVoltage / (dividerTopOhm + dividerBottomOhm);
  const batterySenseVoltage = batteryVoltage * (dividerBottomOhm / (dividerTopOhm + dividerBottomOhm));

  return {
    nodes: {
      VBAT: batteryVoltage,
      VREG_5V: 5.0,
      VDD_3V3: 3.3,
      BAT_SENSE: batterySenseVoltage,
      GND: 0,
    },
    currents: {
      R1: dividerCurrentA,
      R2: dividerCurrentA,
    },
    power: {
      R1: dividerCurrentA * dividerCurrentA * dividerTopOhm,
      R2: dividerCurrentA * dividerCurrentA * dividerBottomOhm,
    },
  };
}

export function generateWaveforms(project) {
  const sampleCount = Math.floor((project.telemetry.durationMs / 1000) * project.telemetry.sampleRateHz);
  const dt = 1 / project.telemetry.sampleRateHz;
  const pwmPeriod = 1 / project.telemetry.pwmFrequencyHz;
  const channels = [[], [], [], []];

  for (let i = 0; i < sampleCount; i += 1) {
    const time = i * dt;
    const phase = time % pwmPeriod;
    const pwm = phase < pwmPeriod * 0.58 ? 3.3 : 0;
    const current = project.telemetry.motorCurrentBaseA + 0.28 * Math.sin(2 * Math.PI * 200 * time) + (pwm > 0 ? 0.12 : -0.08);
    const imu = 0.15 * Math.sin(2 * Math.PI * 42 * time) + 0.04 * Math.sin(2 * Math.PI * 130 * time);
    const echo = phase > pwmPeriod * 0.2 && phase < pwmPeriod * 0.28 ? 3.3 : 0;
    channels[0].push({ time, value: pwm });
    channels[1].push({ time, value: current });
    channels[2].push({ time, value: imu });
    channels[3].push({ time, value: echo });
  }

  return {
    sampleRateHz: project.telemetry.sampleRateHz,
    channels,
  };
}

export function computeSpectrum(samples, sampleRateHz, bucketCount = 48) {
  const n = Math.min(samples.length, 256);
  const magnitudes = [];

  for (let k = 1; k <= bucketCount; k += 1) {
    let real = 0;
    let imag = 0;
    for (let i = 0; i < n; i += 1) {
      const theta = (2 * Math.PI * k * i) / n;
      const value = samples[i]?.value ?? 0;
      real += value * Math.cos(theta);
      imag -= value * Math.sin(theta);
    }
    magnitudes.push({
      frequency: (k * sampleRateHz) / n,
      magnitude: Math.sqrt(real * real + imag * imag) / n,
    });
  }

  return magnitudes;
}

export function computeForwardKinematics(project) {
  const [l1, l2, l3] = project.robotics.linkLengthsMm;
  const [a1, a2, a3] = project.robotics.jointAnglesDeg.map((deg) => (deg * Math.PI) / 180);
  const x1 = l1 * Math.cos(a1);
  const y1 = l1 * Math.sin(a1);
  const x2 = x1 + l2 * Math.cos(a1 + a2);
  const y2 = y1 + l2 * Math.sin(a1 + a2);
  const x3 = x2 + l3 * Math.cos(a1 + a2 + a3);
  const y3 = y2 + l3 * Math.sin(a1 + a2 + a3);

  return {
    joints: [
      { x: 0, y: 0 },
      { x: x1, y: y1 },
      { x: x2, y: y2 },
      { x: x3, y: y3 },
    ],
    endEffectorMm: { x: x3, y: y3 },
  };
}

export function generateGerberTopCopper(project) {
  const lines = [
    "G04 NEXUS LAB GENERATED TOP COPPER*",
    "%FSLAX24Y24*%",
    "%MOMM*%",
    "%ADD10C,0.2500*%",
    "D10*",
  ];
  for (const trace of project.board.traces.filter((trace) => trace.layer === "Top Copper")) {
    for (let i = 0; i < trace.points.length; i += 1) {
      const point = trace.points[i];
      const x = Math.round(point.x * 10000);
      const y = Math.round(point.y * 10000);
      lines.push(`${i === 0 ? "X" : ""}${x}Y${y}${i === 0 ? "D02" : "D01"}*`);
    }
  }
  lines.push("M02*");
  return lines.join("\n");
}

export function summarizeProject(project) {
  const erc = runERC(project);
  const drc = runDRC(project);
  const power = solvePowerTree(project);
  const telemetry = generateWaveforms(project);
  const robotics = computeForwardKinematics(project);
  const spectrum = computeSpectrum(telemetry.channels[1], telemetry.sampleRateHz);

  return {
    erc,
    drc,
    power,
    telemetry,
    robotics,
    spectrum,
    gerberTopCopper: generateGerberTopCopper(project),
  };
}

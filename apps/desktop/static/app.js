import { sampleProject } from "./runtime/project.js";
import { summarizeProject } from "./runtime/analysis.js";

const page = window.location.pathname.split("/").pop() || "index.html";
const cloneProject = () =>
  typeof structuredClone === "function"
    ? structuredClone(sampleProject)
    : JSON.parse(JSON.stringify(sampleProject));
const PROJECT_STORAGE_KEY = "nexus-project-state-v1";

function loadProjectState() {
  try {
    const raw = window.localStorage.getItem(PROJECT_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore corrupted persisted state and fall back to baseline project.
  }
  return cloneProject();
}

function saveProjectState(project) {
  try {
    window.localStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify(project));
  } catch {
    // Non-fatal in file-based runtime.
  }
}

let projectState = loadProjectState();

function getProject() {
  return projectState;
}

function setProject(nextProject) {
  projectState = nextProject;
  saveProjectState(projectState);
}

function getAnalysis() {
  return summarizeProject(getProject());
}

const schematicState = {
  selectedComponentId: "U3",
  lastFault: "baseline",
};
const pcbState = {
  selectedTraceId: "T6",
  lastFault: "baseline",
};

function findPanel(title) {
  return [...document.querySelectorAll(".panel")].find(
    (panel) => panel.querySelector(".panel-header h3")?.textContent?.trim() === title
  );
}

function setRows(container, rowClass, rows) {
  if (!container) return;
  container.innerHTML = rows
    .map(([left, right, strong = true]) =>
      `<div class="${rowClass}"><span>${left}</span>${strong ? `<strong>${right}</strong>` : `<span>${right}</span>`}</div>`
    )
    .join("");
}

function setConsole(title, lines) {
  const panel = findPanel(title);
  const consoleEl = panel?.querySelector(".console");
  if (!consoleEl) return;
  consoleEl.innerHTML = lines.map((line) => `<div>${line}</div>`).join("");
}

function setPropertyGrid(title, rows) {
  const panel = findPanel(title);
  const grid = panel?.querySelector(".property-grid");
  setRows(grid, "property-row", rows);
}

function setInspectorList(title, rows) {
  const panel = findPanel(title);
  const list = panel?.querySelector(".inspector-list");
  setRows(list, "inspector-row", rows);
}

function updateDashboard() {
  const analysis = getAnalysis();
  const project = getProject();
  const workspaceRows = document.querySelectorAll(".workspace-row");
  const states = [
    `ERC ${analysis.erc.issues.length === 0 ? "Clean" : `${analysis.erc.issues.length} Issues`}`,
    `Place ${analysis.drc.unroutedNets.length === 0 ? "Routed" : "Partial"}`,
    `DRC ${analysis.drc.issues.length === 0 ? "Clean" : `${analysis.drc.issues.length} Issues`}`,
    "Idle",
    `${analysis.telemetry.channels[0].length} Samples`,
    project.firmware.target,
    `${project.robotics.controlLoopHz} Hz`,
    `${project.iot.nodes.length} Nodes`,
    "Static Runtime",
  ];
  workspaceRows.forEach((row, index) => {
    const cells = row.querySelectorAll("span");
    if (cells[1]) cells[1].textContent = states[index] || "Ready";
  });

  setPropertyGrid("Selection Inspector", [
    ["Name", project.name],
    ["Workspace", project.workspace],
    ["Board", `${project.board.widthMm.toFixed(2)} x ${project.board.heightMm.toFixed(2)} mm`],
    ["MCU", "ESP32 DevKit V1"],
    ["Simulation", "Project Model Loaded"],
    ["Telemetry", `${project.telemetry.sampleRateHz} Sa/s configured`],
    ["Run Target", project.firmware.target],
  ]);

  const timeline = findPanel("Activity Timeline")?.querySelector(".timeline");
  if (timeline) {
    timeline.innerHTML = [
      ["14:22:31", `Project model loaded (${analysis.erc.componentCount} components, ${analysis.erc.netCount} nets)`, "Complete"],
      ["14:22:32", `ERC completed with ${analysis.erc.issues.length} issue(s)`, analysis.erc.issues.length === 0 ? "Clean" : "Attention"],
      ["14:22:33", `DRC completed with ${analysis.drc.issues.length} issue(s)`, analysis.drc.issues.length === 0 ? "Clean" : "Attention"],
      ["14:22:34", `Power tree solved: VBAT ${analysis.power.nodes.VBAT.toFixed(2)} V, 3V3 ${analysis.power.nodes.VDD_3V3.toFixed(2)} V`, "Solved"],
      ["14:22:35", `Waveform buffer synthesized: ${analysis.telemetry.channels[0].length} samples`, "Ready"],
    ]
      .map(
        ([time, op, status]) =>
          `<div class="timeline-row"><span>${time}</span><span>${op}</span><span>${status}</span></div>`
      )
      .join("");
  }
}

function updateSchematic() {
  bindSchematicInteractions();
  renderSchematicState();
}

function getSchematicComponent(componentId) {
  return getProject().schematic.components.find((component) => component.id === componentId);
}

function setPinNet(componentId, pinName, nextNet) {
  const component = getSchematicComponent(componentId);
  const pin = component?.pins.find((entry) => entry.name === pinName);
  if (pin) pin.net = nextNet;
}

function restoreBaselineSchematic() {
  setProject(cloneProject());
  schematicState.selectedComponentId = "U3";
  schematicState.lastFault = "baseline";
  pcbState.selectedTraceId = "T6";
  pcbState.lastFault = "baseline";
}

function applySchematicFault(mode) {
  restoreBaselineSchematic();
  if (mode === "output-conflict") {
    setPinNet("U5", "ECHO", "MOTOR_PWM_A");
    schematicState.lastFault = "output-conflict";
  }
  if (mode === "power-short") {
    setPinNet("U2", "GND", "VDD_3V3");
    schematicState.lastFault = "power-short";
  }
  if (mode === "float-servo") {
    setPinNet("U7", "SIG", null);
    schematicState.lastFault = "float-servo";
  }
  setProject(getProject());
  renderSchematicState();
}

function renderSchematicState() {
  const project = getProject();
  const localAnalysis = summarizeProject(project);
  const selected = getSchematicComponent(schematicState.selectedComponentId) ?? project.schematic.components[0];
  if (!selected) return;

  setPropertyGrid("Inspector", [
    ["Device", selected.name],
    ["Reference", selected.id],
    ["Library", selected.kind ?? "component"],
  ]);

  setInspectorList("Inspector", [
    ["Footprint", selected.kind === "mcu" ? "ESP32-DEVKIT-V1" : "Pending"],
    ["Value", selected.valueOhm ? `${selected.valueOhm} ohm` : selected.kind ?? "device"],
    ["Pins", `${selected.pins.length} mapped`],
    ["Rules", localAnalysis.erc.issues.length === 0 ? "ERC Clean" : `${localAnalysis.erc.issues.length} issue(s)`],
  ]);

  const netTree = document.getElementById("schematic-net-tree");
  if (netTree) {
    const netCounts = new Map();
    project.schematic.components.forEach((component) => {
      component.pins.forEach((pin) => {
        if (!pin.net) return;
        netCounts.set(pin.net, (netCounts.get(pin.net) ?? 0) + 1);
      });
    });
    netTree.innerHTML = [...netCounts.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(
        ([net, count], index) =>
          `<div class="tree-row${index === 0 ? " active" : ""}"><strong>${net}</strong><span>${count} pin${count === 1 ? "" : "s"}</span></div>`
      )
      .join("");
  }

  const ercLines =
    localAnalysis.erc.issues.length === 0
      ? [
          "[ERC] Connectivity, drive strength, and power nets verified.",
          "[ERC] No output conflicts detected.",
          "[ERC] All monitored nets satisfy baseline checks.",
        ]
      : localAnalysis.erc.issues.map((issue) => `[${issue.code}] ${issue.message}`);
  const consoleEl = document.getElementById("schematic-erc-console");
  if (consoleEl) {
    consoleEl.innerHTML = ercLines.map((line) => `<div>${line}</div>`).join("");
  }

  const status = document.getElementById("schematic-run-status");
  if (status) {
    status.innerHTML = `<span class="dot"></span>${localAnalysis.erc.issues.length === 0 ? "ERC Clean" : `${localAnalysis.erc.issues.length} ERC Issue(s)`}`;
  }

  document.querySelectorAll(".chip[data-component-id]").forEach((node) => {
    const componentId = node.getAttribute("data-component-id");
    const hasIssue = localAnalysis.erc.issues.some((issue) => issue.message.includes(componentId ?? ""));
    node.classList.toggle("selected", componentId === selected.id);
    node.classList.toggle("issue", hasIssue);
  });
}

function bindSchematicInteractions() {
  const runButton = document.getElementById("run-erc-button");
  if (runButton && !runButton.dataset.bound) {
    runButton.dataset.bound = "true";
    runButton.addEventListener("click", () => renderSchematicState());
  }

  const actions = [
    ["inject-output-conflict", "output-conflict"],
    ["inject-short-circuit", "power-short"],
    ["float-servo-net", "float-servo"],
    ["repair-schematic", "baseline"],
  ];
  actions.forEach(([id, mode]) => {
    const button = document.getElementById(id);
    if (button && !button.dataset.bound) {
      button.dataset.bound = "true";
      button.addEventListener("click", () => {
        if (mode === "baseline") {
          restoreBaselineSchematic();
          renderSchematicState();
          if (page === "pcb-layout.html") renderPCBState();
        } else {
          applySchematicFault(mode);
        }
      });
    }
  });

  document.querySelectorAll(".chip[data-component-id]").forEach((chip) => {
    if (chip.dataset.bound) return;
    chip.dataset.bound = "true";
    chip.addEventListener("click", () => {
      schematicState.selectedComponentId = chip.getAttribute("data-component-id") || "U3";
      renderSchematicState();
    });
  });
}

function updateBreadboard() {
  const project = getProject();
  setPropertyGrid("Assembly Inspector", [
    ["Selected", "ESP32 DevKit"],
    ["Origin", "X 44.40 / Y 21.10 mm"],
    ["Rotation", "0 deg"],
  ]);
  setInspectorList("Assembly Inspector", [
    ["Snap Grid", "2.54 mm"],
    ["Jumper State", `${project.schematic.components.length} modules placed`],
    ["Collision Check", "No overlap detected"],
    ["Power Rail", "5V + 3V3 staged"],
  ]);
}

function updatePCB() {
  bindPCBInteractions();
  renderPCBState();
}

function getTrace(traceId) {
  return getProject().board.traces.find((trace) => trace.id === traceId);
}

function restoreBaselineBoard() {
  setProject(cloneProject());
  pcbState.selectedTraceId = "T6";
  pcbState.lastFault = "baseline";
  schematicState.selectedComponentId = "U3";
  schematicState.lastFault = "baseline";
}

function applyPcbFault(mode) {
  restoreBaselineBoard();
  const project = getProject();
  if (mode === "clearance") {
    const trace = project.board.traces.find((entry) => entry.id === "T5");
    if (trace) {
      trace.points = [{ x: 48, y: 24.05 }, { x: 56, y: 24.05 }, { x: 56, y: 34.05 }];
      pcbState.selectedTraceId = "T5";
      pcbState.lastFault = "clearance";
    }
  }
  if (mode === "width") {
    const trace = project.board.traces.find((entry) => entry.id === "T10");
    if (trace) {
      trace.width = 0.12;
      pcbState.selectedTraceId = "T10";
      pcbState.lastFault = "width";
    }
  }
  if (mode === "remove-route") {
    project.board.traces = project.board.traces.filter((trace) => trace.id !== "T10");
    pcbState.selectedTraceId = "T6";
    pcbState.lastFault = "remove-route";
  }
  setProject(project);
  renderPCBState();
}

function renderPCBState() {
  const project = getProject();
  const analysis = getAnalysis();
  const trace = getTrace(pcbState.selectedTraceId) ?? project.board.traces[0];
  if (!trace) return;

  const minClearanceText =
    Number.isFinite(analysis.drc.stats.minimumClearanceMm)
      ? `${analysis.drc.stats.minimumClearanceMm.toFixed(3)} mm`
      : "N/A";

  setPropertyGrid("Board Inspector", [
    ["Net", trace.net],
    ["Layer", trace.layer],
    ["Clearance", `${project.board.minClearanceMm.toFixed(2)} mm`],
  ]);

  setInspectorList("Board Inspector", [
    ["Trace Width", `${trace.width.toFixed(2)} mm`],
    ["Via Style", "0.60 / 0.30 mm"],
    ["DRC", analysis.drc.issues.length === 0 ? "Clean" : `${analysis.drc.issues.length} issue(s)`],
    ["Copper Pour", "GND plane staged"],
  ]);

  const netTree = document.getElementById("pcb-net-tree");
  if (netTree) {
    const grouped = new Map();
    project.board.traces.forEach((entry) => {
      grouped.set(entry.net, (grouped.get(entry.net) ?? 0) + 1);
    });
    netTree.innerHTML = [...grouped.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(
        ([net, count]) =>
          `<div class="tree-row${net === trace.net ? " active" : ""}"><strong>${net}</strong><span>${count} segment${count === 1 ? "" : "s"}</span></div>`
      )
      .join("");
  }

  const drcConsole = document.getElementById("pcb-drc-console");
  if (drcConsole) {
    const lines =
      analysis.drc.issues.length === 0
        ? [
            `[DRC] Minimum observed clearance ${minClearanceText}`,
            `[DRC] Unrouted nets: none`,
            `[DRC] Routed trace length ${analysis.drc.stats.traceLengthMm.toFixed(2)} mm`,
          ]
        : analysis.drc.issues.map((issue) => `[${issue.code}] ${issue.message}`).concat(
            `[DRC] Unrouted nets: ${analysis.drc.unroutedNets.length ? analysis.drc.unroutedNets.join(", ") : "none"}`
          );
    drcConsole.innerHTML = lines.map((line) => `<div>${line}</div>`).join("");
  }

  const status = document.getElementById("pcb-run-status");
  if (status) {
    status.innerHTML = `<span class="dot"></span>${analysis.drc.issues.length === 0 ? "DRC Clean" : `${analysis.drc.issues.length} DRC Issue(s)`}`;
  }

  document.querySelectorAll(".pcb-traces path[data-trace-id]").forEach((node) => {
    const traceId = node.getAttribute("data-trace-id");
    const traceEntry = getTrace(traceId || "");
    const hasIssue = analysis.drc.issues.some((issue) => issue.message.includes(traceId ?? ""));
    node.classList.toggle("selected", traceId === trace.id);
    node.classList.toggle("issue", hasIssue);
    if (traceEntry) {
      node.style.strokeWidth = `${Math.max(3, traceEntry.width * 18)}`;
    }
  });
}

function bindPCBInteractions() {
  const runButton = document.getElementById("run-drc-button");
  if (runButton && !runButton.dataset.bound) {
    runButton.dataset.bound = "true";
    runButton.addEventListener("click", () => renderPCBState());
  }

  [
    ["pcb-inject-clearance", "clearance"],
    ["pcb-inject-width", "width"],
    ["pcb-remove-route", "remove-route"],
    ["pcb-repair-board", "baseline"],
  ].forEach(([id, mode]) => {
    const button = document.getElementById(id);
    if (button && !button.dataset.bound) {
      button.dataset.bound = "true";
      button.addEventListener("click", () => {
        if (mode === "baseline") {
          restoreBaselineBoard();
          renderPCBState();
          if (page === "schematic.html") renderSchematicState();
        } else {
          applyPcbFault(mode);
        }
      });
    }
  });

  document.querySelectorAll(".pcb-traces path[data-trace-id]").forEach((path) => {
    if (path.dataset.bound) return;
    path.dataset.bound = "true";
    path.addEventListener("click", () => {
      pcbState.selectedTraceId = path.getAttribute("data-trace-id") || "T6";
      renderPCBState();
    });
  });
}

function updateCode() {
  const analysis = getAnalysis();
  const project = getProject();
  setPropertyGrid("Build Inspector", [
    ["Environment", project.firmware.target],
    ["Framework", project.firmware.framework],
    ["Upload Port", "Not attached"],
  ]);
  setInspectorList("Build Inspector", [
    ["Target", "ESP32 DevKit V1"],
    ["Profile", "Debug"],
    ["Flash", "Standby"],
    ["Serial", `${project.firmware.serialBaud} baud configured`],
  ]);
  setConsole("Compiler Output", [
    `[PIO] Active environment ${project.firmware.target}`,
    `[PIO] Toolchain ${project.firmware.toolchain}`,
    `[LINT] Battery sense expected ${analysis.power.nodes.BAT_SENSE.toFixed(2)} V at ADC divider output`,
  ]);
}

function pathFromSeries(series, width, height, yMin, yMax) {
  const range = yMax - yMin || 1;
  return series
    .map((point, index) => {
      const x = 40 + (index / Math.max(1, series.length - 1)) * (width - 80);
      const y = 20 + ((yMax - point.value) / range) * (height - 40);
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function updateTelemetry() {
  const analysis = getAnalysis();
  const project = getProject();
  const scopePaths = document.querySelectorAll(".scope-trace");
  if (scopePaths.length >= 4) {
    const channels = analysis.telemetry.channels;
    const ranges = [
      [0, 3.3],
      [0.4, 1.4],
      [-0.25, 0.25],
      [0, 3.3],
    ];
    scopePaths.forEach((path, index) => {
      path.setAttribute("d", pathFromSeries(channels[index], 820, 260, ranges[index][0], ranges[index][1]));
    });
  }

  const spectrumPath = document.querySelector(".spectrum-line");
  const spectrumFill = document.querySelector(".spectrum-fill");
  if (spectrumPath && spectrumFill) {
    const mags = analysis.spectrum;
    const maxMag = Math.max(...mags.map((item) => item.magnitude), 1);
    const path = mags
      .map((item, index) => {
        const x = 40 + (index / Math.max(1, mags.length - 1)) * 720;
        const y = 224 - (item.magnitude / maxMag) * 160;
        return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");
    spectrumPath.setAttribute("d", path);
    spectrumFill.setAttribute("d", `${path} L760 240 L40 240 Z`);
  }

  setConsole("Acquisition Queue", [
    `[ACQ] Sample rate ${project.telemetry.sampleRateHz} Sa/s`,
    `[ACQ] Duration ${project.telemetry.durationMs} ms`,
    `[ACQ] Channels armed: 4`,
  ]);
  setConsole("Measurement Inspector", [
    `RMS Current: ${Math.sqrt(analysis.telemetry.channels[1].reduce((sum, point) => sum + point.value * point.value, 0) / analysis.telemetry.channels[1].length).toFixed(3)} A`,
    `Battery: ${project.telemetry.batteryVoltageV.toFixed(2)} V`,
    `Dominant PWM: ${project.telemetry.pwmFrequencyHz} Hz`,
  ]);
}

function updateSimulation() {
  const project = getProject();
  setPropertyGrid("Environment Controls", [
    ["World Frame", "ENU"],
    ["Length Unit", "m"],
    ["Integrator", "Fixed Step"],
  ]);
  setInspectorList("Environment Controls", [
    ["Physics", "Semi-Implicit Euler"],
    ["Collision", "Broadphase grid"],
    ["Sensors", "Deterministic sample clocks"],
    ["Actuator Model", `${project.schematic.components.filter((component) => component.kind === "actuator" || component.kind === "driver").length} device models`],
  ]);
}

function updateRobotics() {
  const analysis = getAnalysis();
  const project = getProject();
  const end = analysis.robotics.endEffectorMm;
  setPropertyGrid("Joint State", [
    ["Robot", "3-Link Lab Arm"],
    ["Payload", `${project.robotics.payloadKg.toFixed(2)} kg`],
    ["End Effector", `X ${end.x.toFixed(1)} / Y ${end.y.toFixed(1)} mm`],
  ]);
  setInspectorList("Joint State", [
    ["Servo Bus", "Pending hardware attach"],
    ["Localization", "Planar frame"],
    ["SLAM", "Not applicable"],
    ["Collision Scene", "Static obstacle set"],
  ]);
}

function updateIoT() {
  const project = getProject();
  setPropertyGrid("Bus Inspector", [
    ["Gateway", project.iot.gateway],
    ["IP", "Not assigned"],
    ["Clock", "Unsynchronized"],
  ]);
  setInspectorList("Bus Inspector", project.iot.protocols.map((protocol) => [protocol, "Configured"]));
}

function updateCopilot() {
  const analysis = getAnalysis();
  const project = getProject();
  setPropertyGrid("Context Sources", [
    ["Reasoning Mode", "Engineering"],
    ["Units", "SI"],
    ["Solver", "Power tree + DRC summary"],
  ]);
  setInspectorList("Context Sources", [
    ["Workspace", project.name],
    ["Schematic", `${analysis.erc.netCount} nets`],
    ["Telemetry", `${analysis.telemetry.channels[0].length} samples buffered`],
    ["Codebase", `${project.firmware.files.length} indexed files`],
  ]);
  setConsole("Agent Tasks", [
    `[TASK] ERC summary available (${analysis.erc.issues.length} issue(s))`,
    `[TASK] DRC summary available (${analysis.drc.issues.length} issue(s))`,
    `[TASK] Power tree solved for VBAT/VREG/3V3 rails`,
  ]);
}

document.title = `${getProject().name} · NEXUS LAB`;

if (page === "index.html") updateDashboard();
if (page === "schematic.html") updateSchematic();
if (page === "breadboard.html") updateBreadboard();
if (page === "pcb-layout.html") updatePCB();
if (page === "code.html") updateCode();
if (page === "telemetry.html") updateTelemetry();
if (page === "simulation.html") updateSimulation();
if (page === "robotics.html") updateRobotics();
if (page === "iot.html") updateIoT();
if (page === "copilot.html") updateCopilot();

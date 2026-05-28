# NEXUS Engineering Context

## Architecture Overview

NEXUS is a desktop-first intelligent engineering operating system built as a hybrid monorepo combining Tauri (Rust) and Next.js (TypeScript/React). The system provides a native desktop experience with web technologies for the frontend, leveraging Rust for system-level operations and performance-critical components.

## Monorepo Structure

```
nexus/
├── apps/
│   └── desktop/              # Main Tauri + Next.js desktop application
│       ├── src/              # Next.js frontend source
│       ├── src-tauri/        # Tauri Rust backend
│       └── out/              # Next.js build output (served by Tauri)
├── packages/
│   ├── design-tokens/        # Shared design system tokens
│   ├── ipc-client/           # Frontend IPC client for Tauri communication
│   ├── types/                # Shared TypeScript type definitions
│   └── ui/                   # Shared React UI components
├── crates/
│   └── simulation/           # Rust simulation engine crate
├── .ai/                      # AI engineering context (this directory)
└── package.json              # Root package.json (workspace configuration)
```

### Workspace Configuration

- **Package Manager**: pnpm (workspace protocol)
- **Build Orchestration**: Turbo
- **Node Version**: >=18.0.0
- **Rust Toolchain**: 2021 edition

## Runtime Boundaries

### Frontend Runtime (Next.js)
- **Framework**: Next.js 14.2.4 (App Router)
- **Runtime Environment**: Browser (via Tauri webview)
- **Port**: 3000 (development)
- **Build Output**: Static export to `apps/desktop/out/`
- **State Management**: Zustand
- **Styling**: TailwindCSS + custom design tokens

### Backend Runtime (Tauri)
- **Framework**: Tauri 2.0.0-rc.0
- **Runtime Environment**: Native OS process
- **Rust Edition**: 2021
- **Async Runtime**: Tokio
- **Entry Point**: `apps/desktop/src-tauri/src/main.rs`

### Shared Rust Crates
- **Location**: `crates/`
- **Purpose**: Reusable Rust libraries shared across Tauri apps
- **Current Crate**: `simulation` - Simulation engine for engineering computations

## Frontend/Backend Responsibilities

### Frontend (Next.js + React)
**Responsibilities:**
- UI rendering and user interaction
- State management (Zustand stores)
- Client-side business logic
- Data visualization
- IPC command invocation
- Routing and navigation

**Boundaries:**
- Cannot directly access filesystem
- Cannot execute system commands
- Must communicate with Rust via IPC
- No direct database access

### Backend (Tauri + Rust)
**Responsibilities:**
- Filesystem operations
- System command execution
- Native OS integration
- Performance-critical computations
- Simulation engine execution
- IPC command handlers
- Window management

**Boundaries:**
- No direct UI rendering
- No DOM access
- Must expose functionality via IPC commands
- State should be minimal and functional

## Tauri + Next.js Relationship

### Build Integration
1. **Development Mode**:
   - Next.js dev server runs on `localhost:3000`
   - Tauri dev window loads from dev URL
   - Hot reload enabled for both frontend and backend

2. **Production Build**:
   - Next.js builds static export to `apps/desktop/out/`
   - Tauri bundles the static files into the binary
   - No external server required

### Communication Architecture
- **IPC Protocol**: Tauri commands (invoke/handle pattern)
- **Data Serialization**: JSON via serde
- **Type Safety**: Shared TypeScript types in `@nexus/types`

### Window Management
- **Single Window Architecture**: Primary desktop window
- **Frameless Design**: Custom title bar implementation
- **Transparent Window**: Glassmorphism UI support
- **Dimensions**: 1280x800 (default)

## IPC Architecture

### Command Pattern
Tauri uses a command-based IPC system where the frontend invokes commands and the Rust backend handles them.

### Frontend Invocation (via @nexus/ipc-client)
```typescript
import { invoke } from '@nexus/ipc-client';

const result = await invoke<ReturnType>('commandName', { param1, param2 });
```

### Backend Handler (Rust)
```rust
#[tauri::command]
fn command_name(param1: Type1, param2: Type2) -> Result<ReturnType, String> {
    // Implementation
}
```

### IPC Client Package
**Location**: `packages/ipc-client/`
**Purpose**: Type-safe wrapper around Tauri's invoke API
**Features**:
- Command type definitions
- Error handling
- Response type inference

### Current IPC Commands
Located in `apps/desktop/src-tauri/src/lib.rs`:
- System operations
- Simulation engine integration
- Filesystem operations

## Package Responsibilities

### @nexus/types
**Purpose**: Shared TypeScript type definitions
**Responsibilities**:
- IPC command request/response types
- Domain model types
- Configuration types
- Shared interfaces

**Dependencies**: None (pure types)

### @nexus/design-tokens
**Purpose**: Design system tokens and constants
**Responsibilities**:
- Color palettes
- Typography scales
- Spacing values
- Breakpoint definitions
- Animation durations

**Dependencies**: None

### @nexus/ui
**Purpose**: Shared React UI components
**Responsibilities**:
- Reusable UI primitives
- Design system components
- Layout components
- Interactive components

**Dependencies**:
- `@nexus/design-tokens`
- React (peer dependency)

### @nexus/ipc-client
**Purpose**: Type-safe IPC communication layer
**Responsibilities**:
- Tauri command invocation
- Type definitions for commands
- Error handling utilities
- Command registration

**Dependencies**:
- `@nexus/types`
- `@tauri-apps/api`

### nexus-simulation (Rust Crate)
**Purpose**: Simulation engine for engineering computations
**Responsibilities**:
- Physics simulations
- Mathematical computations
- Data processing algorithms
- Performance-critical calculations

**Dependencies**:
- serde (serialization)
- tokio (async runtime)
- rand (random number generation)

### nexus-desktop-app (Tauri App)
**Purpose**: Main desktop application shell
**Responsibilities**:
- Window management
- IPC command handlers
- Filesystem operations
- System integration
- Simulation engine orchestration

**Dependencies**:
- tauri
- nexus-simulation
- serde, serde_json
- tokio

## Technology Stack

### Frontend
- **Framework**: Next.js 14.2.4 (App Router)
- **UI Library**: React 18.3.1
- **State Management**: Zustand 4.5.2
- **Styling**: TailwindCSS 3.4.4
- **Icons**: Lucide React 0.395.0
- **Immutability**: Immer 10.1.1
- **TypeScript**: 5.5.2 (strict mode)

### Backend
- **Framework**: Tauri 2.0.0-rc.0
- **Language**: Rust (2021 edition)
- **Async Runtime**: Tokio 1.38.0
- **Serialization**: serde 1.0.204, serde_json 1.0.120
- **Cell Storage**: once_cell 1.19.0

### Development Tools
- **Package Manager**: pnpm 9.4.0
- **Build System**: Turbo 2.0.4
- **Linting**: ESLint 9.5.0
- **Formatting**: Prettier 3.3.2
- **Git Hooks**: Husky 9.0.11
- **Commit Linting**: Commitlint 19.3.0

## Development Workflow

### Starting Development
```bash
pnpm dev  # Starts both Next.js dev server and Tauri dev window
```

### Building for Production
```bash
pnpm build  # Builds all packages and creates Tauri binary
```

### Linting and Formatting
```bash
pnpm lint    # Lint all packages
pnpm format  # Format all files with Prettier
```

## Key Architectural Decisions

### Why Tauri + Next.js?
- **Performance**: Rust backend for system operations
- **Developer Experience**: Modern React/Next.js tooling
- **Bundle Size**: Smaller than Electron (no Chromium bundled)
- **Security**: Tauri's security model
- **Cross-platform**: Native desktop apps for Windows, macOS, Linux

### Why Monorepo?
- **Code Sharing**: Shared packages across frontend
- **Type Safety**: Single source of truth for types
- **Consistent Tooling**: Unified build/lint/format config
- **Atomic Commits**: Changes across packages in single commit

### Why Zustand?
- **Simplicity**: Minimal boilerplate
- **Performance**: No context provider overhead
- **Type Safety**: Excellent TypeScript support
- **Flexibility**: Easy to compose stores

### Why Turbo?
- **Parallel Execution**: Fast builds across packages
- **Incremental Builds**: Smart caching
- **Workspace Awareness**: Understands monorepo structure
- **Remote Caching**: Optional for teams

# NEXUS Engineering Rules

## Coding Conventions

### General Principles
- **Clarity over cleverness**: Write code that is easy to understand
- **Consistency**: Follow existing patterns in the codebase
- **Minimalism**: Only add what's necessary
- **Type safety**: Leverage TypeScript and Rust type systems
- **Performance**: Consider performance implications for hot paths

### File Organization
- **One export per file**: Prefer single exports for clarity
- **Barrel exports**: Use `index.ts` files for package exports
- **Co-locate**: Keep related files together
- **Flat structure**: Avoid deep nesting when possible

## TypeScript Rules

### Strict Mode Configuration
All TypeScript projects MUST use strict mode with the following compiler options (already configured in `tsconfig.base.json`):

```json
{
  "strict": true,
  "noImplicitAny": true,
  "strictNullChecks": true,
  "strictFunctionTypes": true,
  "noImplicitThis": true,
  "alwaysStrict": true,
  "noUnusedLocals": true,
  "noUnusedParameters": true,
  "noImplicitReturns": true,
  "noFallthroughCasesInSwitch": true,
  "noUncheckedIndexedAccess": true
}
```

### Type Definitions
- **No `any`**: Never use `any` type. Use `unknown` with type guards if necessary
- **Explicit returns**: Always annotate function return types for exported functions
- **Interface vs Type**: Use `interface` for object shapes that can be extended, `type` for unions and computed types
- **Readonly**: Use `readonly` for immutable data structures
- **NonNull assertion**: Avoid `!` non-null assertion. Use proper null checks

### Naming Conventions
- **Files**: `PascalCase.ts` for React components, `camelCase.ts` for utilities
- **Components**: `PascalCase` (e.g., `PanelSystem.tsx`)
- **Functions**: `camelCase` (e.g., `invokeCommand`)
- **Constants**: `UPPER_SNAKE_CASE` (e.g., `MAX_PANELS`)
- **Types/Interfaces**: `PascalCase` (e.g., `SimulationConfig`)
- **Enums**: `PascalCase` with `UPPER_SNAKE_CASE` members

### Import Standards
- **Absolute imports**: Use workspace package imports (e.g., `@nexus/types`)
- **Relative imports**: Only for same-package files (e.g., `./utils`)
- **Order**: Group imports in this order:
  1. External libraries
  2. Workspace packages
  3. Relative imports
  4. Type imports (if separate)
- **No barrel index abuse**: Avoid importing from deep barrel files
- **Named exports**: Prefer named exports over default exports

### React Specific Rules
- **Functional components**: Only use functional components with hooks
- **Props interface**: Always define props interface explicitly
- **No prop drilling**: Use context or state management for deep prop passing
- **Component size**: Keep components under 300 lines. Split if larger
- **Hook naming**: Custom hooks must start with `use` (e.g., `useSimulation`)
- **No inline functions**: Avoid inline function definitions in JSX. Use `useCallback`

### State Management (Zustand)
- **Store naming**: `useXxxStore` pattern (e.g., `useNexusStore`)
- **Action naming**: Verbs for actions (e.g., `setPanel`, `removePanel`)
- **Selector usage**: Use selectors for derived state
- **Immer integration**: Use Immer for complex state updates
- **Store location**: Keep stores in `store/` directory

## Rust Engineering Rules

### Code Style
- **Use rustfmt**: All Rust code must be formatted with rustfmt
- **Use clippy**: All Rust code must pass clippy lints
- **Error handling**: Use `Result<T, E>` for fallible operations, never `unwrap()` in production code
- **Panic**: Only panic for truly unrecoverable errors
- **Documentation**: Document all public functions with `///`

### Naming Conventions (Rust)
- **Functions/Methods**: `snake_case`
- **Types/Structs**: `PascalCase`
- **Constants**: `SCREAMING_SNAKE_CASE`
- **Modules**: `snake_case`
- **Macros**: `snake_case!` (with macro name in snake_case)

### Error Handling
- **Use Result**: Return `Result<T, E>` for fallible operations
- **Custom errors**: Define custom error types with `thiserror`
- **Error context**: Use `anyhow` for error context in application code
- **Never unwrap**: Use `?` operator or match on Result
- **Error messages**: Provide helpful, actionable error messages

### Async/Await
- **Use Tokio**: All async code uses Tokio runtime
- **Spawn tasks**: Use `tokio::spawn` for concurrent operations
- **Cancel tokens**: Consider cancellation for long-running tasks
- **Blocking**: Avoid blocking in async contexts. Use `spawn_blocking` if necessary

### Tauri Commands
- **Command naming**: `snake_case` for command names
- **Serialization**: Use `serde` for all command parameters and returns
- **Error returns**: Return `Result<T, String>` from commands
- **State management**: Use Tauri's state management for shared state
- **Window commands**: Prefix window-related commands with `window_`

### Memory Safety
- **Avoid unsafe**: Never use `unsafe` unless absolutely necessary
- **Borrow checker**: Respect borrow checker rules
- **Lifetime annotations**: Use explicit lifetimes when needed
- **Clone vs Copy**: Prefer `Copy` for small types, `Clone` for larger

## Architecture Constraints

### Frontend Constraints
- **No direct filesystem access**: Must use IPC for file operations
- **No native modules**: Cannot use Node.js native modules
- **No server-side code**: Next.js runs in static export mode
- **No external APIs**: All external communication must go through Rust backend
- **No eval**: Never use `eval()` or `Function()`
- **No innerHTML**: Use React rendering, avoid `dangerouslySetInnerHTML`

### Backend Constraints
- **No UI code**: Rust backend must not contain UI logic
- **No DOM access**: Cannot access webview DOM directly
- **State minimalism**: Keep backend state minimal and functional
- **Command granularity**: Commands should be focused and single-purpose
- **No blocking UI**: Long-running operations must not block the UI thread

### Package Constraints
- **No circular dependencies**: Packages must not depend on each other circularly
- **Dependency direction**: Types → Design Tokens → UI → IPC Client → App
- **Shared types**: All shared types must be in `@nexus/types`
- **UI isolation**: UI package must not depend on app-specific logic
- **IPC isolation**: IPC client must not contain business logic

## Forbidden Patterns

### TypeScript
- **Forbidden**: `any` type
- **Forbidden**: `@ts-ignore` comments
- **Forbidden**: Default exports (use named exports)
- **Forbidden**: Prop drilling beyond 2 levels
- **Forbidden**: Inline styles (use Tailwind classes)
- **Forbidden**: Multiple exports from single file (use barrel files)
- **Forbidden**: Mixing UI and business logic in components

### Rust
- **Forbidden**: `unwrap()` in production code
- **Forbidden**: `expect()` in production code
- **Forbidden**: `unsafe` blocks without extensive justification
- **Forbidden**: Blocking operations in async contexts
- **Forbidden**: Global mutable state (use Tauri state instead)
- **Forbidden**: `panic!` in library code
- **Forbidden**: Dead code (use `#[allow(dead_code)]` sparingly)

### React
- **Forbidden**: Class components
- **Forbidden**: `useEffect` for data fetching (use React Query or similar)
- **Forbidden**: Deeply nested components (>5 levels)
- **Forbidden**: Prop drilling
- **Forbidden**: Inline event handlers in JSX (use `useCallback`)
- **Forbidden**: Missing dependency arrays in hooks

### General
- **Forbidden**: Hardcoded secrets or API keys
- **Forbidden**: Commented-out code (remove it)
- **Forbidden**: TODO comments without issue references
- **Forbidden**: Large files (>500 lines)
- **Forbidden**: Copy-pasted code (extract to function)
- **Forbidden**: Magic numbers (use constants)

## Workspace Rules

### Commit Conventions
- **Conventional commits**: Use conventional commit format (feat, fix, docs, etc.)
- **Commit message format**: `type(scope): description`
- **Atomic commits**: One logical change per commit
- **No WIP commits**: Complete work before committing
- **Commitlint**: All commits must pass commitlint

### Branch Strategy
- **Main branch**: `main` is protected
- **Feature branches**: Create branches from `main`
- **Branch naming**: `feature/description` or `fix/description`
- **Pull requests**: Required for all changes to `main`

### Code Review
- **All changes**: Must be reviewed before merging
- **Self-review**: Review your own code before requesting review
- **Review focus**: Architecture, correctness, style
- **Approval**: At least one approval required

### Testing
- **Unit tests**: Required for business logic
- **Integration tests**: Required for IPC commands
- **E2E tests**: Required for critical user flows
- **Coverage**: Maintain >80% code coverage

### Documentation
- **README**: Each package must have a README
- **API docs**: Public APIs must be documented
- **Comments**: Complex logic must be commented
- **Changelog**: Maintain CHANGELOG for releases

## Performance Guidelines

### Frontend Performance
- **Code splitting**: Use dynamic imports for large components
- **Lazy loading**: Lazy load routes and heavy components
- **Memoization**: Use `React.memo` and `useMemo` appropriately
- **Virtualization**: Use virtual lists for long lists
- **Image optimization**: Optimize images, use next/image

### Backend Performance
- **Async operations**: Use async for I/O operations
- **Caching**: Cache expensive computations
- **Batching**: Batch IPC commands when possible
- **Memory efficiency**: Avoid unnecessary allocations
- **Profiling**: Profile hot paths and optimize

### Build Performance
- **Turbo cache**: Leverage Turbo's caching
- **Parallel builds**: Build packages in parallel
- **Incremental builds**: Only rebuild changed packages
- **Tree shaking**: Ensure unused code is eliminated

## Security Rules

### Frontend Security
- **CSP**: Configure Content Security Policy
- **No eval**: Never use eval or similar
- **Input validation**: Validate all user inputs
- **XSS prevention**: Use React's built-in XSS protection
- **No inline scripts**: Avoid inline JavaScript

### Backend Security
- **Input validation**: Validate all IPC command parameters
- **Filesystem access**: Restrict filesystem operations
- **Command execution**: Validate and sanitize commands
- **Error messages**: Don't expose sensitive information in errors
- **Rate limiting**: Implement rate limiting for expensive operations

### Dependency Security
- **Audit dependencies**: Regularly audit with `npm audit` and `cargo audit`
- **Update dependencies**: Keep dependencies updated
- **Vulnerability scanning**: Use security scanning tools
- **Supply chain**: Verify package integrity

## Tooling Rules

### Required Tools
- **Node.js**: >=18.0.0
- **pnpm**: >=8.0.0
- **Rust**: Stable with 2021 edition
- **Turbo**: 2.0.4

### Pre-commit Hooks
- **Husky**: Git hooks configured
- **Lint-staged**: Run linters on staged files
- **Prettier**: Format code before commit
- **Type check**: Run TypeScript type check

### CI/CD
- **All commits**: Must pass CI
- **Type check**: Required for all packages
- **Lint**: Required for all packages
- **Tests**: Required for all changes
- **Build**: Must build successfully

## Enforcement

### Automated Enforcement
- **TypeScript**: Strict mode compiler errors
- **Rust**: Clippy warnings as errors
- **ESLint**: Lint errors block commits
- **Prettier**: Format errors block commits
- **Commitlint**: Invalid commits rejected

### Manual Enforcement
- **Code review**: Reviewers enforce architecture rules
- **Architecture review**: Major changes require architecture review
- **Security review**: Security-sensitive changes require security review

### Violation Handling
- **Minor violations**: Fix before merge
- **Major violations**: Discuss and document exceptions
- **Rule updates**: Update rules with team consensus
- **Grandfathering**: Existing code may need gradual refactoring

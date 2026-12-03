<!--
Sync Impact Report:
- Version change: none (placeholder template) → 1.0.0
- Modified principles: replaced Speckit placeholders with root engineering + frontend domain principles instantiated for weni-webchannel
- Added sections: Quality Standards, Project Constraints, Governance (real rules)
- Removed sections: template placeholder sections [SECTION_2_NAME], [SECTION_3_NAME]
- Follow-up TODOs:
  - TODO(TYPESCRIPT): bootstrap tsconfig.json, strict mode, and Webpack TS loader so new files can be TypeScript
  - TODO(BEM): migrate nested `.push-*` SCSS to BEM as files are substantially modified
  - TODO(TESTS): colocate tests under `__tests__/` for new component/store/adapter work; existing Enzyme tests remain until rewritten

Provenance:
- Source: weni-ai/vtex-cx-engineering-constitutions (main)
- Domains: frontend
-->

# Weni Webchannel Constitution

## Core Principles

### I. Version Control and Review

All code MUST enter the main branch through a pull request. A merge MUST require at least one approved review and a green CI run. Direct pushes to the main branch MUST be blocked via platform branch protection.

**Rationale:** the policy is only real when enforced by the platform, not by trust. Peer review and a protected main branch keep history auditable and prevent unreviewed changes from reaching production.

### II. Security and Secrets

Secrets MUST never be committed to the repository. Secrets MUST be provided by an external secrets manager and injected at runtime. Access MUST follow least privilege by default. Dependencies MUST come only from trusted sources and MUST be checked for known vulnerabilities. This widget ships to host pages as a public bundle (`wwc-*.js` / `push-webchat`); build-time `process.env` values that land in Webpack output MUST be treated as public.

**Rationale:** leaked credentials and untrusted dependencies are among the most common and most damaging breaches; a embeddable chat bundle cannot hide what it compiles in.

### III. Client Trust Boundary

The browser executes outside the organization's control. Widget UI state, launcher visibility, and client-side flags MUST be treated as user-experience affordances, never as authorization enforcement. Unauthorized or cross-tenant conversation data MUST NOT be fetched to the client to be filtered in memory. Server secrets, channel credentials that are not the documented public `channelUuid`/`host`/`socketUrl` contract, and private tokens MUST NOT be imported into `src/` or exposed through public Webpack defines.

Untrusted socket payloads, markdown, carousel HTML, and user-typed values MUST NOT reach `dangerouslySetInnerHTML`, `eval`, or unvalidated `javascript:` / `data:` URLs without sanitization (this repository uses DOMPurify at those sinks today). Cross-window `postMessage` listeners MUST validate `origin` against an explicit allowlist. Post-authentication or parameter-driven redirects MUST restrict targets to same-origin paths or an explicit allowlist. Session identifiers and personal data MUST NOT be placed in URLs, unapproved storage, or console output.

**Rationale:** anything shipped in the widget can be inspected or tampered with by the host page, the end user, or an injected script. Sanitized DOM sinks and origin checks prevent XSS, credential leakage, and open redirects on third-party sites.

### IV. Observability

Logs MUST be structured and MUST never contain secrets, session tokens, or sensitive personal data. Errors MUST be traceable across socket, Redux, and UI through correlation or session identifiers that are not dumped in full to the console in production. Errors MUST NOT be silently swallowed; caught failures MUST either be handled as expected control flow or recorded with structured context.

**Rationale:** structured, privacy-safe telemetry makes widget incidents diagnosable on host pages without creating new data-exposure risks.

### V. Code Clarity and Language

All code, identifiers, comments, and technical documentation MUST be written in English; product names such as Weni MAY remain untranslated. Code MUST prioritize clarity over brevity or cleverness. Comments MUST explain *why* a non-obvious decision was made and MUST NOT restate *what* the code already expresses. Dead branches and commented-out code MUST NOT be committed.

**Rationale:** a shared language and self-explanatory code let any engineer read, review, and maintain the widget without hidden context.

### VI. Proportional Design

Every change MUST use the simplest design that satisfies the current specification within the established architecture: React UI under `src/components/Widget`, Redux in `src/store`, socket/session in the Widget layer, Webpack for the embeddable bundle. Abstractions, indirection, or configuration flags MUST NOT be introduced for hypothetical future needs when only a single concrete use case exists. Every encoded decision MUST have a single source of truth in this repository. Root causes MUST be fixed rather than masked; redundant checks SHOULD NOT repeat invariants already enforced by PropTypes, reducers, or an upstream boundary.

**Rationale:** speculative wrappers and duplicate session/socket logic add maintenance cost without solving a real problem today.

### VII. Contained Changes

A change MUST be limited to the context it was asked to address. Refactoring, renaming, reformatting, or behavior adjustments outside that context MUST NOT ride along. A change that stays in scope MAY still span several atomic commits.

**Rationale:** a diff that mixes a socket fix with unrelated SCSS or i18n edits is a change nobody reviewed on purpose.

### VIII. Verification Integrity

Automated checks and tests MUST verify real behavior and MUST fail when that behavior regresses. A test MUST NOT mock away the subject it claims to prove (for example, a sanitization test MUST exercise the sanitizer; a reducer test MUST run the reducer). The per-change Jest suite MUST be deterministic and hermetic: live Weni websocket, Flows, or Google Docs viewer endpoints MUST be stubbed. Suites that hit real dependencies MAY exist only when labeled, run in a separate stage, and never target production. Failing ESLint, Jest, or coverage gates MUST NOT be silenced or skipped without an explicit justification.

**Rationale:** a green Enzyme suite that stubs away the widget contract creates false confidence in a library hosts embed on production sites.

### IX. Versioned Public Widget Contract

The public interfaces of this repository are the React `Widget` props, `WebChat.default.init` / script-tag API documented in `README.md`, and the published `push-webchat` package. Any change to those interfaces MUST be versioned with SemVer (`package.json` + `standard-version`). Changes MUST be backward compatible or ship with an announced deprecation path. Silent breaking changes to init parameters, session persistence, or message rendering MUST NOT be introduced.

**Rationale:** host sites and React apps depend on a stable embed contract; explicit versioning and deprecation give them a path to adapt without outages.

### X. Specification Traceability

An engineering spec either derives from a product spec or originates in engineering. Both are regular paths; neither requires a justification, and either may follow the full or the lite cycle.

When the change has a product spec, the engineering spec MUST derive from exactly one approved product spec and MUST reference it through an immutable, pinned version (commit or tag) — a mutable URL or ID alone MUST NOT be used. The product spec MUST exist and be tagged before its engineering spec is created. An engineering spec MUST NOT redefine the inherited "what": problem, scope, success criteria, and binding decisions. A technical architecture document SHOULD be produced for non-trivial features; when it exists it MUST be linked from the engineering spec, also pinned by commit/tag, but its absence MUST NOT block the engineering spec.

An engineering spec derived from a product spec MUST open with:

```
## Inheritance from Product Spec
- Product Spec: <title> — <URL>
- Pinned version: <commit/tag>
- Architecture doc: <none | URL + commit/tag>
- Inherited binding decisions: <short list>
- Scope of this spec: <slice implemented by this repo>
- Divergences: <none | link to amendment>
```

An engineering spec without a product spec MUST open with:

```
## Origin Without Product Spec
- Product Spec: none
- Problem: <what is wrong or missing, in one or two sentences>
- Acceptance criteria: <observable outcomes that prove the change is done>
```

**Rationale:** pinning intent to a tagged spec keeps widget delivery auditable and aligned with product when a product spec exists, and keeps hotfixes verifiable against stated acceptance criteria when it does not.

### XI. No Silent Divergence

When a technical need contradicts something inherited from the product spec, the divergence MUST NOT be implemented silently. It MUST be raised as an amendment in the product repository and recorded in the engineering spec's `Divergences` field. Once the amendment is approved and tagged, `Pinned version` MUST be updated. A technical difference that contradicts nothing inherited is an implementation decision and MUST live in the engineering spec. This principle applies only to specs derived from a product spec.

**Rationale:** silent deviations in an embeddable widget make host-facing behavior drift from agreed product intent with no audit trail.

### XII. Commit Messages

Commits MUST follow Conventional Commits: `<type>: <description>`. Allowed types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`. The description MUST be imperative, specific, and no longer than 50 characters. Commits MUST be atomic. This repository enforces the message format with commitlint and Husky (`commit-msg`).

**Rationale:** conventional commits enable `standard-version` changelog generation and SemVer for `push-webchat`.

### XIII. Changelog Maintenance

This public library MUST maintain `CHANGELOG.md` in Keep a Changelog form (generated via `standard-version`). Every user-facing change MUST appear under Added, Changed, Deprecated, Removed, Fixed, or Security. Version bumps MUST follow SemVer. Pull requests SHOULD update the changelog as required by `.github/pull_request_template.md`.

**Rationale:** hosts upgrading the script tag or npm package need a predictable record of widget impact.

### XIV. Type Safety

All new files MUST be written in TypeScript once a TypeScript toolchain exists in this repository. **Exception (until toolchain exists):** there is no `tsconfig.json` today; new files MAY remain JavaScript provided public React props use PropTypes. JavaScript files SHOULD only be modified for bug fixes or small changes; substantial modifications SHOULD include migration to TypeScript. Type definitions MUST be explicit; `any` SHOULD be avoided except at untyped library boundaries. Strict mode MUST be enabled when TypeScript is introduced.

**Rationale:** static typing catches errors at compile time. The exception avoids blocking delivery before the Webpack/Jest TypeScript pipeline is bootstrapped; it is not a permanent waiver.

### XV. Single Responsibility

Each file SHOULD contain no more than 350 lines of code. Each function MUST have only one responsibility. Render logic MUST stay declarative: complex conditions MUST be extracted to named booleans or helpers rather than nested JSX. Large files such as `src/index.js` and Widget socket handling MUST NOT grow further without extracting a focused module when substantially modified.

**Rationale:** small, focused units are easier to test and review; the current large entry file is technical debt, not a pattern to extend.

### XVI. Naming Conventions

Variable and function names MUST use `camelCase`. Component names MUST use `PascalCase`. Abbreviations MUST be avoided unless universally understood.

**Exception (directories):** existing UI lives under PascalCase folders (`src/components/Widget/...`) matching React components. New files inside that tree MUST follow that folder convention. New directories outside that tree MUST be lowercase.

**Rationale:** consistent naming reduces search cost; matching the established Widget tree avoids a drive-by rename of the entire embed UI.

### XVII. Component Architecture

Components MUST be named descriptively and grouped with related UI under `src/components/Widget`. Props MUST have descriptive names. Event props MUST be prefixed with `on` (for example `onWidgetEvent`). Methods that handle state updates SHOULD be prefixed with `handle`. Local UI flags MUST be named for what they represent (for example `isChatOpen`).

**Rationale:** a predictable component tree makes the launcher, conversation, sender, and message types navigable.

### XVIII. Styling Standards

CSS selectors MUST use classes only; IDs MUST be reserved for JavaScript targeting when no alternative exists (the embed mount `#webchat` is an allowed host-page hook, not a widget-internal ID). Nested selectors SHOULD be avoided in new SCSS. Visual values MUST use existing widget CSS variables / shared SCSS (`src/scss/variables.scss`, `common.scss`) instead of one-off hardcoded colors or spacing when a token already exists. New widget classes MUST keep the `push-` prefix so styles do not leak into or collide with host pages.

**Rationale:** the widget is injected into unknown host CSS; a `push-` prefix and shared variables are the isolation and theming contract.

### XIX. BEM Methodology

New CSS class names MUST follow BEM: block `.push-block`, element `.push-block__element`, modifier `.push-block--modifier`. Elements MUST NOT nest in class names (`.push-block__elem`, not `.push-block__elem1__elem2`). **Exception:** existing nested `.push-*` SCSS MAY remain until that file is substantially modified, at which point new selectors in that file MUST follow BEM.

**Rationale:** BEM plus the `push-` prefix keeps host-page isolation and predictable specificity as the widget grows.

### XX. State Management

Global widget state MUST live in the Redux store (`src/store`: `behavior`, `messages`, `metadata` reducers). State MUST NOT be duplicated across components and the store. Related state SHOULD stay in the existing reducer modules. Local component state SHOULD be preferred when the data does not need to be shared (for example ephemeral input focus).

**Rationale:** a single Redux tree is how session, messages, and metadata stay consistent across launcher and conversation.

### XXI. Async State Correctness

Socket connect, send, reconnect, and media upload flows MUST track loading, success, and error consistently. Silent failures MUST NOT occur; errors MUST be surfaced in the UI or logged with structured context. Contradictory states MUST be prevented. Double submit of the sender MUST be guarded. Concurrent socket callbacks MUST NOT let a stale response overwrite newer message or session state. Optimistic UI MUST roll back on failure.

**Rationale:** out-of-order websocket replies and reconnect loops are a primary source of broken chat UX (see existing reconnect-loop fixes in the changelog).

### XXII. API Integration

HTTP and socket I/O MUST be encapsulated outside presentational components (Widget socket layer, store dispatcher, dedicated helpers under `src/utils`). API and socket errors MUST NOT surface as unhandled exceptions. Loading and error states MUST be reflected in the UI.

**Rationale:** separating transport from rendering lets message components stay testable and keeps socket retries in one place.

### XXIII. API and Data Boundaries

Backend and socket contracts MUST remain at the adapter boundary. Internal JS/TS MUST use camelCase. Snake_case fields from Flows, websocket payloads, or session storage MUST be normalized at the edge. Raw payload shapes MUST NOT leak into presentational components. DTOs that intentionally represent the wire format MAY keep backend naming.

**Rationale:** the widget talks to Weni websocket and Flows hosts; normalizing at the edge keeps React/Redux refactorable when the wire format changes.

## Quality Standards

### Testing

Components, Redux reducers/actions, and adapters with business or interaction logic MUST have automated tests. New tests SHOULD be colocated in a `__tests__/` subdirectory (or next to the module, matching existing `test/` folders until those files are moved). Tests MUST verify user-observable behavior, rendered async states, accessibility semantics, and normalized socket/API boundaries rather than Enzyme implementation details of internals. The per-change command is `yarn test` (Jest).

**Rationale:** behavior-focused tests survive refactors and prove what host-page users see, complementing verification integrity.

### Accessibility

Interactive controls (launcher, sender, quick replies, session dialogs) MUST be keyboard accessible. Form inputs MUST have associated labels. Color MUST NOT be the only means of conveying information. Images MUST have meaningful `alt` text or `alt=""`. Focus states MUST be visible.

**Rationale:** the widget is embedded on public sites; inaccessible chat is both a legal risk and a broken product.

### Performance

Unused dependencies MUST be removed. Frequent handlers (typing, scroll, resize) MUST debounce or memoize heavy work. Message lists MUST be keyed by stable message identifiers, not array indices. Subscriptions, timers, socket listeners, and observers MUST be cleaned up on unmount/close. Bundle size SHOULD be considered before adding dependencies; the production artifact is a Webpack bundle hosts load on first paint.

**Rationale:** embed size and leaked socket listeners affect every host page that loads the widget.

### Internationalization

User-facing strings MUST NOT be hardcoded; they MUST go through i18next (`src/utils/i18n.js`) with parity across supported locales (`en`, `pt`, `es`). Date, number, and currency formatting MUST respect the user's locale. New strings in a PR MUST be localized in all supported languages before merge.

**Rationale:** Weni serves multilingual operators and end users; missing locale keys produce English-only regressions in production.

## Project Constraints

- **Stack:** React 16, Redux 4 with Immutable.js, Webpack 4 (`webpack.dev.js` / `webpack.prod.js`), SCSS, Jest 20 + Enzyme, ESLint (Airbnb) + Prettier, i18next, DOMPurify, SocketCluster (`src/socketcluster.min.js`) and `@stomp/stompjs`.
- **Layout:** UI in `src/components/Widget`; state in `src/store`; shared helpers in `src/utils`; styles in colocated `style.scss` / `src/scss`.
- **Distribution:** npm package `push-webchat` (`main`/`module`) and the hosted script-tag bundle; `prepare` runs production Webpack.
- **Do not** introduce a second state library, a second i18n system, or a CSS-in-JS layer without an explicit constitution amendment.

## Governance

This constitution supersedes informal team practice and Speckit plan/task templates when they conflict. Specs and plans MUST include a Constitution Check. `/speckit.analyze` MUST treat a conflict with any MUST in this document as CRITICAL.

Amendments MUST be made in `.specify/memory/constitution.md` via pull request, with an updated Sync Impact Report, SemVer bump, and `Last Amended` date. **MAJOR** redefines or removes a principle; **MINOR** adds a principle or section; **PATCH** clarifies wording. `Ratified` stays at the original date. Project-specific exceptions already recorded in a principle MAY be removed (tightening) in a MINOR when the follow-up TODO is done.

Compliance is demonstrated by protected main, review + CI, Conventional Commits, changelog entries for user-facing releases, tests for behavior under change, and no new secrets or unsanitized HTML sinks.

**Version**: 1.0.0 | **Ratified**: 2026-12-01 | **Last Amended**: 2026-12-01

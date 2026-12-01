# Engineering Specification: Fix Send Button When Connection Optimization Is Enabled

**Repository**: `weni-webchannel` — frontend

**Feature Branch**: `001-fix-optimized-send-button`

**Created**: 2026-12-01

**Status**: Draft

## Origin Without Product Spec
- Product Spec: none
- Problem: When `useConnectionOptimization` is `true` (or `channelUuid` is in the connection-optimization allowlist), the widget defers opening the WebSocket until the user sends a message, leaving `Widget.state.isConnected` as `false`. Because `Sender` still renders `<button type="submit" className="push-send" disabled={!isConnected}>`, clicking the send button does nothing even though typing and submitting via Enter work and lazy socket initialization is already implemented in `Widget.handleMessageSubmit`.
- Acceptance criteria:
  1. When `useConnectionOptimization` is `true` (or `channelUuid` is in the `connectionOptimization` allowlist) and the WebSocket is not yet connected (`isConnected` is `false`, `disabledInput` is `false`, `userInput` is non-empty text), the send button (`button.push-send`) is enabled (`disabled` is `false`).
  2. Clicking `button.push-send` in that unconnected state submits the form, triggers lazy WebSocket initialization via `Widget.handleMessageSubmit` -> `connectSocket({ sendInitPayload: true })`, optimistically adds the user message, clears the input, and emits the queued message once `ready_for_message` arrives.
  3. When `useConnectionOptimization` is `true` (or `channelUuid` is allowlisted) and audio or video recording is active while `isConnected` is `false`, `button.push-send` is enabled so clicking it stops/captures and submits the recording.
  4. Even when `useConnectionOptimization` is `true` (or `channelUuid` is allowlisted), `button.push-send` is disabled whenever `disabledInput` is `true` (for example after `forbidden` or `MAX_RECONNECT_ATTEMPTS` dispatches `disconnectServer()`) or `userInput === 'disable'`.
  5. When `useConnectionOptimization` is `false` and `channelUuid` is not allowlisted, `button.push-send` remains disabled while `isConnected` is `false`, and is also disabled when `disabledInput` is `true` or `userInput === 'disable'`.

## Scope in This Repository

**This repository implements**:
- Centralizing the send-button disabled decision in `src/utils/connectionOptimization.js` so `useConnectionOptimization` and the `channelUuids` allowlist share a single source of truth.
- Forwarding `useConnectionOptimization` and `channelUuid` through the widget component hierarchy (`WidgetLayout` -> `Conversation` -> `Sender`) with complete `PropTypes`.
- Updating `Sender` to compute `button.push-send`'s `disabled` attribute through `connectionOptimization.isSendButtonDisabled(...)` instead of hardcoding `disabled={!isConnected}`.
- Automated Jest + Enzyme tests reproducing the bug and verifying all optimized, non-optimized, recording, and disabled-input paths.

**Out of scope here**:
- Backend Weni WebSocket / Flows session registration, `ready_for_message` handshake, or channel allowlist configuration (owned by Weni backend / socket service).
- Host-page embed configuration changes (owned by host applications passing `useConnectionOptimization` to `WebChat.default.init` or `<Widget />`).
- Refactoring unrelated `Sender` mechanics (such as pre-existing global `event.preventDefault()` in `sendMessageInterceptor` or adding `:disabled` SCSS styling).
- Migrating existing JavaScript files in the widget tree to TypeScript (no TypeScript toolchain exists in this repository yet).

**Depends on**:
- Weni WebSocket server contract already used by `Widget.connectSocket` and `Widget.handleBotUtterance`: accepts `{ type: 'register', from, callback, session_type, token? }` on `onopen`, responds with `{ type: 'ready_for_message', data: { history } }` to flush queued client messages, and rejects unauthorized clients with `{ type: 'forbidden' }` or `{ type: 'error', error: 'unable to register: ...' }`.

## Current State

- `src/utils/connectionOptimization.js` — holds the hardcoded `channelUuids` `Set` (`'8f88bef2-c9ec-45da-a027-b9007f856485'`) and exposes `isWidgetVisible({ props })` and `shouldConnectSocketWhenWidgetIsInitialized({ props })`. Both methods duplicate the `props.useConnectionOptimization || isChannelUuidOptimized(props.channelUuid)` check, and there is no helper governing send-button availability.
- `src/components/Widget/index.js` — initializes `state.isConnected` to `false` (line 144) and sets it to `true` only inside `socket.socket.onopen` (line 847). `initializeWidget()` skips `connectSocket()` when `shouldConnectSocketWhenWidgetIsInitialized()` returns `false` (line 884). `handleMessageSubmit()` already handles lazy connection (`if (this.props.socket.socket === null) { this.connectSocket({ sendInitPayload: true }); }`, lines 1049-1051) and queues outgoing messages in `this.messagesWaitingToBeSent` until `ready_for_message` arrives (lines 424-456, 1093-1097, 1131-1135). `render()` already passes `isConnected`, `channelUuid`, and `useConnectionOptimization` to `WidgetLayout` (lines 1264-1267).
- `src/components/Widget/layout.js` — calls `connectionOptimization.isWidgetVisible({ props })` (line 23) and passes `disabledInput` and `isConnected` to `Conversation`, but does not forward `useConnectionOptimization` or `channelUuid` to `Conversation` and omits `useConnectionOptimization` from `WidgetLayout.propTypes`.
- `src/components/Widget/components/Conversation/index.js` — forwards `disabledInput` and `isConnected` to `Sender`, and does not accept or forward `useConnectionOptimization` or `channelUuid`.
- `src/components/Widget/components/Conversation/components/Sender/index.js` — enables `<textarea className="push-new-message">` using `disabled={disabledInput || userInput === 'disable'}` (line 352; `!isConnected` was removed in commit `565ab636`), and pressing Enter dispatches a synthetic `submit` event directly on `formEl.current` (lines 261-266). However, `<button type="submit" className="push-send" disabled={!isConnected}>` (line 369) still blocks clicks whenever `isConnected` is `false`.
- `src/components/Widget/socketEvents.js` — sets `isConnected: false` on socket close (line 10), retries with exponential backoff up to `MAX_RECONNECT_ATTEMPTS = 10`, and dispatches `disconnectServer()` + `openSessionMessage()` when exhausted (lines 16-21).
- `src/store/reducers/behaviorReducer.js` — defaults `disabledInput` to `false` (line 18), sets `connected: true, disabledInput: false` on `CONNECT` (line 121), and sets `connected: false, disabledInput: true` on `DISCONNECT` (line 124).
- `src/index.js` and `index.js` — expose `useConnectionOptimization` (default `false` in `src/index.js:299`) on `<Widget />` and `WebChat.default.init`.
- `src/components/Widget/test/metadataInput.test.js` and `src/components/Widget/test/index.test.js` — existing Jest + Enzyme test seams for `Sender` (mounted with a real Redux store via `initStore`) and `Widget`.

## Technical Approach

### Components Affected

| Component | Change | Why |
|-----------|--------|-----|
| `src/utils/connectionOptimization.js` | modified | Extract shared `isOptimizationEnabled(props)` helper and add `isSendButtonDisabled({ props })` as the single source of truth for send-button availability. |
| `src/components/Widget/layout.js` | modified | Forward `useConnectionOptimization` and `channelUuid` to `Conversation` and add `useConnectionOptimization: PropTypes.bool` to `WidgetLayout.propTypes`. |
| `src/components/Widget/components/Conversation/index.js` | modified | Accept and forward `useConnectionOptimization` and `channelUuid` to `Sender`, with matching `PropTypes`. |
| `src/components/Widget/components/Conversation/components/Sender/index.js` | modified | Accept `useConnectionOptimization` (default `false`) and `channelUuid` props, compute a named boolean `isSendButtonDisabled` via `connectionOptimization.isSendButtonDisabled(...)`, and bind `disabled={isSendButtonDisabled}` on `button.push-send`. |
| `src/utils/__tests__/connectionOptimization.test.js` (or colocated test) | new | Unit tests for `connectionOptimization.isSendButtonDisabled` across `useConnectionOptimization`, allowlisted `channelUuid`, `isConnected`, `disabledInput`, and `userInput === 'disable'`. |
| `src/components/Widget/components/Conversation/components/Sender/__tests__/index.test.js` (and/or `src/components/Widget/test/`) | new | Behavior and flow tests for `Sender` and `Widget` covering send-button click triggering lazy WebSocket connect, queuing until `ready_for_message`, recording mode, non-optimized disabled behavior, and permanent disconnect disabled behavior. |

### Flow

1. **Initialization with connection optimization active**: Host mounts `Widget` with `useConnectionOptimization={true}` (or an allowlisted `channelUuid`). When no recent session exists (and no `initPayload` for a fresh session), `Widget.initializeWidget()` skips `connectSocket()`, leaving `socket.socket === null`, `Widget.state.isConnected === false`, and `behavior.disabledInput === false`. `WidgetLayout` remains visible via `connectionOptimization.isWidgetVisible({ props })`.
2. **Prop propagation**: `Widget` passes `isConnected`, `channelUuid`, and `useConnectionOptimization` to `WidgetLayout`; `WidgetLayout` forwards them alongside `disabledInput` to `Conversation`; `Conversation` forwards them to `Sender`.
3. **Send-button disabled evaluation**: Inside `Sender`, a named boolean `isSendButtonDisabled` is computed via:
   - `connectionOptimization.isSendButtonDisabled({ props: { isConnected, disabledInput, userInput, useConnectionOptimization, channelUuid } })`.
   - Inside `src/utils/connectionOptimization.js`:
     - If `Boolean(props.disabledInput || props.userInput === 'disable')` is `true`, return `true` (always disabled regardless of connection optimization).
     - Otherwise, if `isOptimizationEnabled(props)` (`Boolean(props.useConnectionOptimization || isChannelUuidOptimized(props.channelUuid))`) is `true`, return `false` (send button enabled even while `!props.isConnected`).
     - Otherwise, return `!props.isConnected` (preserves existing non-optimized behavior).
4. **Click-to-send lazy connect flow (text)**: User opens chat, types text (`userInput` becomes non-empty), and `Sender` renders `<button type="submit" className="push-send" disabled={false}>`. Clicking the button fires the form `submit` event -> `sendMessageInterceptor` -> `Widget.handleMessageSubmit(event)`. `handleMessageSubmit` detects `this.props.socket.socket === null`, calls `this.connectSocket({ sendInitPayload: true })` to open the WebSocket, dispatches `addUserMessage` optimistically, pushes the `emitUserMessage` closure into `this.messagesWaitingToBeSent` (since `this.isReadyToSendMessage` is `false`), and synchronously clears `event.target.message.value` and dispatches `setUserInput('')`. Once `onopen` registers the client and the server replies with `ready_for_message`, `Widget.handleBotUtterance` sets `this.isReadyToSendMessage = true` and flushes `this.messagesWaitingToBeSent`.
5. **Click-to-send lazy connect flow (audio/video recording)**: User starts audio or video recording while unconnected (`isAudioRecording` or `isVideoRecording` is `true`). `button.push-send` is enabled (`disabled={false}`), so clicking it runs `sendMessageInterceptor` -> `stopRecording(true)` / pause & `stopVideoRecording(true)` -> `setSelectedFiles([file])` -> `useEffect` invokes `sendMessage({ type: 'attachment', files })` -> `Widget.handleMessageSubmit` lazily connects and queues the base64 attachment until `ready_for_message`.
6. **Permanent disconnect / disabled input**: If the server returns `{ type: 'forbidden' }` or `socketOnClose` reaches `MAX_RECONNECT_ATTEMPTS`, `Widget` / `socketEvents` dispatches `disconnectServer()`, setting `behavior.disabledInput` to `true`. Both `<textarea>` and `button.push-send` become disabled even when `useConnectionOptimization` is `true`.

### Rejected Alternatives

- **Unconditionally remove `disabled={!isConnected}` from `button.push-send`**: Rejected because non-optimized channels intentionally disable the send button while disconnected/reconnecting (introduced in commit `1f74bc22`). Removing it globally would alter behavior outside the `useConnectionOptimization` scope.
- **Pass `isConnected={this.state.isConnected || isOptimized}` from `Widget`**: Rejected because overloading `isConnected` to report `true` when no WebSocket exists misrepresents connection state, makes future bugs likely, and violates code clarity.
- **Read `useConnectionOptimization` or duplicate `channelUuids` directly inside `Sender`**: Rejected because `src/utils/connectionOptimization.js` is the single source of truth for both the `useConnectionOptimization` flag and the allowlisted `channelUuids` set; duplicating that check would allow drift.
- **Enable the button only while `socket.socket === null` (disable during handshake and transient reconnect)**: Rejected because `<textarea>` and Enter submission remain enabled during WebSocket handshake and transient reconnect (queueing cleanly in `messagesWaitingToBeSent`), so disabling only the button during handshake would cause button flicker and inconsistent click-vs-Enter UX while adding extra socket-state plumbing to `Sender`.

## Contracts

| Interface | Change | Version impact | Backward compatible |
|-----------|--------|----------------|---------------------|
| `Widget` prop `useConnectionOptimization` & `WebChat.default.init({ useConnectionOptimization })` (`src/index.js`, `index.js`) | modified (behavior fix: send button now works before lazy socket connect) | patch | yes |
| `WidgetLayout` props (`src/components/Widget/layout.js`) | modified (added `useConnectionOptimization: PropTypes.bool` to `propTypes`, already passed by `Widget`) | patch | yes (optional prop) |
| `Conversation` props (`src/components/Widget/components/Conversation/index.js`) | modified (added optional `useConnectionOptimization: PropTypes.bool`, `channelUuid: PropTypes.string`) | patch | yes (optional props) |
| `Sender` props (`src/components/Widget/components/Conversation/components/Sender/index.js`) | modified (added optional `useConnectionOptimization: PropTypes.bool` defaulting to `false`, `channelUuid: PropTypes.string`) | patch | yes (optional props, defaults preserve non-optimized behavior) |
| `connectionOptimization` helper (`src/utils/connectionOptimization.js`) | modified (added `isSendButtonDisabled({ props })`) | patch | yes (additive internal helper) |

**Consumers affected**: Host websites and React applications integrating `push-webchat` / `wwc-*.js` with `useConnectionOptimization: true` or an allowlisted `channelUuid`. Consumers are notified via `CHANGELOG.md` under `Fixed` in the next `standard-version` patch release (`2.27.3`).

## Non-Functional Requirements

### Peak Load

- **Declared peak**: Burst user submission rate of up to 10 click/submit attempts per second over a 5-second window per active browser tab, across high-traffic host-page peaks (e.g., seasonal retail peaks such as Black Friday with tens of thousands of concurrent host-page visitors loading the widget with `useConnectionOptimization: true`).
- **Behavior at peak**: `connectionOptimization.isSendButtonDisabled` executes in \(O(1)\) synchronous time (`Set.has` + boolean checks) with zero allocations or network calls. Lazy WebSocket creation on first send preserves reduced server connection fan-out during idle page loads, and `if (this.props.socket.socket === null)` in `Widget.handleMessageSubmit` ensures rapid clicks during the WebSocket handshake open at most one WebSocket connection per widget instance.

### Observability

- **Logging**: No new console logs are introduced for pure UI disabled-state evaluation (preventing hot-render noise and avoiding PII/token leakage). When clicking the send button triggers lazy socket creation, existing structured lifecycle traces in `Widget` and `socketEvents` (`SOCKET ONOPEN`, `SOCKET ONCLOSE`, `SOCKET_ONERROR`, `SOCKET RECONNECT CAP REACHED`, `SOCKET RECEIVED ERROR`) record connection progression without logging `sessionToken` or message content.
- **Correlation**: The session identifier (`uniqueFrom` / `session_id` sent in the `register` handshake) correlates client socket events with server-side Weni WebSocket logs and is not dumped to the browser console by this change.
- **Error handling**: Caught errors in `connectionOptimization` (only present in `shouldConnectSocketWhenWidgetIsInitialized` for storage/timestamp parsing) remain isolated; `isSendButtonDisabled` is pure boolean logic with safe defaults so missing props cannot throw or silently swallow failures.

### Failure Handling

- **Lazy WebSocket failure / transient drop**: If the WebSocket opened on send-button click fails or drops before `ready_for_message`, `socketOnClose` (`src/components/Widget/socketEvents.js`) retries with exponential backoff (`BASE_DELAY_MS = 1000ms`, `1000 * 2 ** reconnectAttempts`, capped at `MAX_DELAY_MS = 30000ms`, bounded at `MAX_RECONNECT_ATTEMPTS = 10`). Messages remain queued in `this.messagesWaitingToBeSent` and flush once `ready_for_message` is received.
- **Terminal connection failure**: When `reconnectAttempts >= 10` or the server returns `{ type: 'forbidden' }`, `canReconnect` is set to `false` and `disconnectServer()` is dispatched, setting `behavior.disabledInput = true` (which disables both `<textarea>` and `button.push-send`) and opening the session status message when retries are exhausted.
- **Recovery timeout**: Existing `recoveryFallbackTimeout` in `Widget.forceChatConnection` remains `3000ms`.
- **Double submit / idempotency**: On the first click of `button.push-send`, `Widget.handleMessageSubmit` trims `event.target.message.value`, immediately clears `event.target.message.value = ''`, and dispatches `setUserInput('')` (which unmounts `button.push-send` in favor of camera/mic icons). A second rapid submit before re-render sees an empty trimmed message and is a no-op; `if (this.props.socket.socket === null)` prevents opening duplicate WebSockets; `this.messagesWaitingToBeSent` is cleared immediately after flushing on `ready_for_message`.

### Security and Authorization

- **Trust boundary**: All props (`useConnectionOptimization`, `channelUuid`, `isConnected`, `disabledInput`, `userInput`) and DOM button attributes live in the untrusted browser context. Enabling `button.push-send` is strictly a client UX affordance, never an authorization gate.
- **Server-side authorization**: On the first send, `connectSocket` sends `{ type: 'register', from, callback, session_type, token? }` to the Weni WebSocket server, which enforces channel and `sessionToken` authorization server-side and responds with `{ type: 'forbidden' }` or `{ type: 'error', error: 'unable to register: ...' }` on rejection.
- **Secrets & sanitization**: No secrets are introduced or exposed. No new HTML sinks, `dangerouslySetInnerHTML` usages, `postMessage` handlers, redirects, or storage entries are added.

## Test Strategy

| Success / acceptance criterion | How this repository proves it |
|--------------------------------|-------------------------------|
| AC1: Send button enabled when `useConnectionOptimization` is `true` (or `channelUuid` is allowlisted) and `isConnected` is `false` | Unit test on `connectionOptimization.isSendButtonDisabled` + Enzyme mount test on `Sender` with `isConnected={false}` and `useConnectionOptimization={true}` (and separately with allowlisted `channelUuid`) asserting `button.push-send` has `disabled === false` (reproduces the bug before the fix). |
| AC2: Clicking send button submits form, lazily connects socket, adds user message, clears input, and flushes queued message on `ready_for_message` | Full widget/sender flow test mounting `Widget` (with `useConnectionOptimization={true}`, unconnected stubbed socket where `socket.socket === null`, real Redux store via `initStore`) -> typing message -> clicking/submitting via `button.push-send` -> asserting `socket.createSocket()` called once, `addUserMessage` recorded in Redux, input cleared, and `socket.socket.send` emits the queued message payload after simulating `onopen` and `ready_for_message`. |
| AC3: Send button enabled during audio/video recording when `useConnectionOptimization` is `true` and `isConnected` is `false` | Enzyme mount test on `Sender` with `useConnectionOptimization={true}`, `isConnected={false}`, simulating camera/mic recording start and asserting `button.push-send` renders with `disabled === false`. |
| AC4: Send button disabled when `disabledInput` is `true` or `userInput === 'disable'`, even with `useConnectionOptimization` `true` | Unit test on `connectionOptimization.isSendButtonDisabled` + Enzyme mount test on `Sender` with `useConnectionOptimization={true}` and `disabledInput={true}` (and after dispatching `disconnectServer()` to the real `behaviorReducer`, plus `SET_USER_INPUT` `'disable'`) asserting `button.push-send` has `disabled === true`. |
| AC5: Non-optimized widget (`useConnectionOptimization={false}` and non-allowlisted `channelUuid`) keeps send button disabled when `isConnected` is `false`, and disabled when `disabledInput` is `true` or `userInput === 'disable'` | Unit test on `connectionOptimization.isSendButtonDisabled` + Enzyme mount test on `Sender` with default/`false` `useConnectionOptimization` and `isConnected={false}` asserting `button.push-send` has `disabled === true`, and with `isConnected={true}` asserting `disabled === false` (unless `disabledInput` or `userInput === 'disable'`). |

**Flow coverage**:
- End-to-end optimized lazy-connect flow: mount `Widget` with `useConnectionOptimization={true}` and empty storage -> verify no eager WebSocket creation -> open chat -> enter text -> verify `button.push-send` is enabled -> submit via send button -> verify single lazy `createSocket()`, optimistic message in store, input cleared -> simulate `onopen` + `ready_for_message` -> verify queued user message emitted over WebSocket.
- Allowlisted `channelUuid` flow (`'8f88bef2-c9ec-45da-a027-b9007f856485'` with `useConnectionOptimization={false}`) behaving identically to `useConnectionOptimization={true}`.
- Non-optimized flow (`useConnectionOptimization={false}`): button disabled when `isConnected={false}`, enabled when `isConnected={true}`.

**Failure paths covered**:
- Permanent disconnect (`disconnectServer()` -> `disabledInput: true`) disables `button.push-send` even when `useConnectionOptimization={true}`.
- `userInput === 'disable'` disables `button.push-send` in both optimized and non-optimized modes.
- Rapid double submission while socket is connecting does not create a second WebSocket or dispatch duplicate messages.
- Whitespace-only input does not emit a message or open unnecessary emissions.

**Stubbed at the boundary**:
- WebSocket transport (`socket` object / `WebSocket` constructor) stubbed at the `Widget` prop / global `WebSocket` boundary.
- Browser storage (`mocks/localStorageMock.js`) and `navigator.mediaDevices` (for recording state test) stubbed at the browser API boundary.
- Static assets (`mocks/fileMock.js`) and styles (`mocks/styleMock.js`) via Jest `moduleNameMapper`.
- `connectionOptimization`, `Sender`, `Conversation`, `WidgetLayout`, `Widget`, and Redux reducers (`initStore`) run unmocked so real behavior is verified (`npm test` / `yarn test`).

## Rollout and Rollback

- **Rollout**: Delivered as a patch release (`2.27.2` -> `2.27.3`) via PR with review, green Jest suite, and `standard-version` changelog update (`CHANGELOG.md` under `Fixed`). No backend coordination or deployment ordering is required, and no new feature flag is needed because the fix applies strictly to the existing `useConnectionOptimization` flag and allowlisted channels.
- **Verification in production**: After publishing the bundle, open a host page configured with `useConnectionOptimization: true` in a fresh browser session (no `chat_session`), verify no WebSocket opens on page load, open the widget, type a message, click the send button, and confirm the WebSocket connects and the message is sent and answered.
- **Rollback**: Revert the patch commit or roll back host-page script-tag / npm `push-webchat` version to `2.27.2`. Rollback is completely safe because this change introduces no persisted storage schema changes, no Redux state shape changes, and no WebSocket wire protocol changes.

## Constitution Alignment

| Principle | How this spec complies | Exception + justification |
|-----------|------------------------|---------------------------|
| I. Version Control and Review & II. Security and Secrets | Change lands via PR with approved review and green CI; introduces no secrets, no new dependencies, and no new Webpack build-time env values. | none |
| III. Client Trust Boundary | Treats send-button `disabled` state strictly as a UX affordance; authorization remains enforced server-side during the WebSocket `register` handshake. No new DOM sinks, storage keys, or secrets. | none |
| IV. Observability | Relies on existing socket lifecycle logs without logging tokens or PII; pure boolean helper does not swallow errors. | none |
| V. Code Clarity and Language | All identifiers (`isSendButtonDisabled`, `isOptimizationEnabled`), comments, spec, and tests are in English with clear, self-explanatory names and no dead code. | none |
| VI. Proportional Design | Extends the existing `src/utils/connectionOptimization.js` module as the single source of truth instead of adding wrappers, duplicate allowlists, or new flags. Fixes the root cause in `Sender` rather than working around it. | none |
| VII. Contained Changes | Limits edits strictly to `connectionOptimization.js`, prop forwarding in `WidgetLayout` and `Conversation`, `Sender`'s button `disabled` prop, and tests. No unrelated SCSS, i18n, or `Sender` refactors ride along. | none |
| VIII. Verification Integrity | Jest + Enzyme tests exercise real `connectionOptimization`, real `Sender`, real `Widget`, and real Redux reducers (`initStore`), stubbing only WebSocket and browser API boundaries, including a test that fails without the fix. | none |
| IX. Versioned Public Widget Contract | Preserves backward compatibility for all `Widget` and `WebChat.default.init` props; ships as a SemVer patch fix. | none |
| X. Specification Traceability | Opens with the exact `## Origin Without Product Spec` format mandated by the constitution (`Product Spec: none`, concrete `Problem`, and observable `Acceptance criteria`). | none |
| XII. Commit Messages & XIII. Changelog Maintenance | Commits will use Conventional Commits (`fix: ...`) and release notes will appear in `CHANGELOG.md` under `Fixed` via `standard-version`. | none |
| XIV. Type Safety | All new/modified component props declare explicit `PropTypes`. | Constitution Principle XIV documented exception: this repository has no `tsconfig.json` or TypeScript Webpack/Jest toolchain yet, and this is a small bug fix in existing JS files; files remain JavaScript with full `PropTypes`. |
| XV. Single Responsibility | Places the decision logic in a small focused function in `src/utils/connectionOptimization.js` and keeps `Sender` render declarative via a named boolean (`isSendButtonDisabled`); avoids adding lines or logic to `src/components/Widget/index.js` (>350 lines). | none |
| XVI. Naming Conventions & XVII. Component Architecture | Uses `camelCase` helpers/props (`isSendButtonDisabled`, `useConnectionOptimization`) and preserves existing `PascalCase` component tree under `src/components/Widget`. | none |
| XX. State Management & XXI. Async State Correctness | Reads existing Redux (`disabledInput`, `userInput`) and `Widget` socket state without duplicating state; preserves double-submit guard and `messagesWaitingToBeSent` ordering. | none |
| XXII. API Integration | Keeps all WebSocket I/O inside `Widget` and `store.js`; `Sender` remains purely presentational with no socket logic. | none |
| Quality Standards (Testing, Accessibility, Performance) | Restores native `<button type="submit">` click/keyboard accessibility when connection optimization is active, adds behavior-focused Jest tests, and adds zero dependencies or runtime overhead. | none |

## Implementation Decisions

- **Centralize disabled logic in `src/utils/connectionOptimization.js`**: Add a shared internal `isOptimizationEnabled(props)` helper reused by `isWidgetVisible`, `shouldConnectSocketWhenWidgetIsInitialized`, and a new `isSendButtonDisabled({ props })` function. This guarantees both `useConnectionOptimization: true` and allowlisted `channelUuids` behave identically across visibility, eager connect, and send-button enablement.
- **Forward `useConnectionOptimization` and `channelUuid` through `WidgetLayout` -> `Conversation` -> `Sender`**: `Widget` already passes both props to `WidgetLayout` (`src/components/Widget/index.js:1266-1267`). Forwarding them through `Conversation` to `Sender` (with `useConnectionOptimization` defaulting to `false` in `Sender`) keeps `isConnected` truthful and allows `Sender` to be tested directly in isolation without `WidgetLayout`.
- **Keep send button enabled during lazy pre-connect and transient reconnect under connection optimization, while enforcing `disabledInput || userInput === 'disable'` in both modes**: This aligns `button.push-send` with `<textarea className="push-new-message">` (which already omits `!isConnected` since commit `565ab636`), prevents click-vs-Enter divergence during initial handshake or transient reconnects, and ensures permanent disconnects (`forbidden` / `MAX_RECONNECT_ATTEMPTS` -> `disabledInput: true`) and metadata input lock (`userInput === 'disable'`) always disable submission.
- **Preserve `!isConnected` disabling when connection optimization is inactive**: When neither `useConnectionOptimization` nor `channelUuids` enables optimization, `isSendButtonDisabled` still returns `true` whenever `!isConnected`, maintaining full backward compatibility with commit `1f74bc22`.

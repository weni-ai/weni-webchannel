import React from 'react';
import { mount } from 'enzyme';
import { Provider } from 'react-redux';
import { disconnectServer, setUserInput } from 'actions';
import LocalStorageMock from 'tests-mocks/localStorageMock';

import ConnectedWidget from '../../../../../../../index';
import Sender from '../index';
import { initStore } from '../../../../../../../store/store';

jest.mock('react-sound', () => {
  const Sound = () => null;
  Sound.status = { STOPPED: 'STOPPED', PLAYING: 'PLAYING' };
  return Sound;
});

const OPTIMIZED_CHANNEL_UUID = '8f88bef2-c9ec-45da-a027-b9007f856485';
const REGULAR_CHANNEL_UUID = '11111111-1111-1111-1111-111111111111';

const defaultSuggestionsConfig = {
  url: '',
  datasets: [],
  language: 'pt_br',
  excludeIntents: [],
  automaticSend: false
};

function createTestStore() {
  const storage = new LocalStorageMock();
  const stubSocket = { socket: null, emit: jest.fn() };
  return initStore('Type a message...', 'Waiting for server...', stubSocket, storage, false, {});
}

describe('<Sender /> send button with connection optimization', () => {
  it('enables send button when useConnectionOptimization is true and socket is disconnected', () => {
    const store = createTestStore();
    store.dispatch(setUserInput('Hello'));

    const wrapper = mount(
      <Provider store={store}>
        <Sender
          sendMessage={jest.fn()}
          inputTextFieldHint="Type a message..."
          disabledInput={false}
          suggestionsConfig={defaultSuggestionsConfig}
          isConnected={false}
          useConnectionOptimization
          channelUuid={REGULAR_CHANNEL_UUID}
        />
      </Provider>
    );

    const sendButton = wrapper.find('button.push-send');
    expect(sendButton).toHaveLength(1);
    expect(sendButton.prop('disabled')).toBe(false);
    wrapper.unmount();
  });

  it('enables send button when channelUuid is allowlisted and socket is disconnected', () => {
    const store = createTestStore();
    store.dispatch(setUserInput('Hello'));

    const wrapper = mount(
      <Provider store={store}>
        <Sender
          sendMessage={jest.fn()}
          inputTextFieldHint="Type a message..."
          disabledInput={false}
          suggestionsConfig={defaultSuggestionsConfig}
          isConnected={false}
          useConnectionOptimization={false}
          channelUuid={OPTIMIZED_CHANNEL_UUID}
        />
      </Provider>
    );

    const sendButton = wrapper.find('button.push-send');
    expect(sendButton).toHaveLength(1);
    expect(sendButton.prop('disabled')).toBe(false);
    wrapper.unmount();
  });

  it('enables send button during audio recording when useConnectionOptimization is true and disconnected', () => {
    const originalMediaDevices = navigator.mediaDevices;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: jest.fn(() => new Promise(() => {}))
      }
    });

    const store = createTestStore();
    const wrapper = mount(
      <Provider store={store}>
        <Sender
          sendMessage={jest.fn()}
          inputTextFieldHint="Type a message..."
          disabledInput={false}
          suggestionsConfig={defaultSuggestionsConfig}
          isConnected={false}
          useConnectionOptimization
          channelUuid={REGULAR_CHANNEL_UUID}
        />
      </Provider>
    );

    wrapper.find('.camera-and-microphone__microphone').simulate('click');
    wrapper.update();

    const sendButton = wrapper.find('button.push-send');
    expect(sendButton).toHaveLength(1);
    expect(sendButton.prop('disabled')).toBe(false);

    wrapper.unmount();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: originalMediaDevices
    });
  });

  it('enables send button during video recording when useConnectionOptimization is true and disconnected', () => {
    const originalMediaDevices = navigator.mediaDevices;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: jest.fn(() => new Promise(() => {}))
      }
    });

    const container = document.createElement('div');
    document.body.appendChild(container);
    const store = createTestStore();
    const wrapper = mount(
      <Provider store={store}>
        <Sender
          sendMessage={jest.fn()}
          inputTextFieldHint="Type a message..."
          disabledInput={false}
          suggestionsConfig={defaultSuggestionsConfig}
          isConnected={false}
          useConnectionOptimization
          channelUuid={REGULAR_CHANNEL_UUID}
        />
      </Provider>,
      { attachTo: container }
    );

    wrapper.find('.camera-and-microphone__camera').simulate('click');
    wrapper.update();

    const sendButton = wrapper.find('button.push-send');
    expect(sendButton).toHaveLength(1);
    expect(sendButton.prop('disabled')).toBe(false);

    wrapper.unmount();
    document.body.removeChild(container);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: originalMediaDevices
    });
  });

  it('disables send button when disabledInput is true or userInput is "disable" even when optimized', () => {
    const store = createTestStore();
    store.dispatch(setUserInput('Hello'));

    const wrapper = mount(
      <Provider store={store}>
        <Sender
          sendMessage={jest.fn()}
          inputTextFieldHint="Type a message..."
          disabledInput
          suggestionsConfig={defaultSuggestionsConfig}
          isConnected={false}
          useConnectionOptimization
          channelUuid={REGULAR_CHANNEL_UUID}
        />
      </Provider>
    );

    expect(wrapper.find('button.push-send').prop('disabled')).toBe(true);
    wrapper.unmount();

    const storeLocked = createTestStore();
    storeLocked.dispatch(setUserInput('disable'));

    const lockedWrapper = mount(
      <Provider store={storeLocked}>
        <Sender
          sendMessage={jest.fn()}
          inputTextFieldHint="Type a message..."
          disabledInput={false}
          suggestionsConfig={defaultSuggestionsConfig}
          isConnected={false}
          useConnectionOptimization
          channelUuid={REGULAR_CHANNEL_UUID}
        />
      </Provider>
    );

    expect(lockedWrapper.find('button.push-send').prop('disabled')).toBe(true);
    lockedWrapper.unmount();
  });

  it('keeps send button disabled when optimization is off and socket is disconnected', () => {
    const store = createTestStore();
    store.dispatch(setUserInput('Hello'));

    const disconnectedWrapper = mount(
      <Provider store={store}>
        <Sender
          sendMessage={jest.fn()}
          inputTextFieldHint="Type a message..."
          disabledInput={false}
          suggestionsConfig={defaultSuggestionsConfig}
          isConnected={false}
          useConnectionOptimization={false}
          channelUuid={REGULAR_CHANNEL_UUID}
        />
      </Provider>
    );

    expect(disconnectedWrapper.find('button.push-send').prop('disabled')).toBe(true);
    disconnectedWrapper.unmount();

    const connectedWrapper = mount(
      <Provider store={store}>
        <Sender
          sendMessage={jest.fn()}
          inputTextFieldHint="Type a message..."
          disabledInput={false}
          suggestionsConfig={defaultSuggestionsConfig}
          isConnected
          useConnectionOptimization={false}
          channelUuid={REGULAR_CHANNEL_UUID}
        />
      </Provider>
    );

    expect(connectedWrapper.find('button.push-send').prop('disabled')).toBe(false);
    connectedWrapper.unmount();
  });

  it('disables send button after disconnectServer() sets behavior disabledInput to true', () => {
    const store = createTestStore();
    store.dispatch(setUserInput('Hello'));
    store.dispatch(disconnectServer());

    const wrapper = mount(
      <Provider store={store}>
        <Sender
          sendMessage={jest.fn()}
          inputTextFieldHint="Type a message..."
          disabledInput={store.getState().behavior.get('disabledInput')}
          suggestionsConfig={defaultSuggestionsConfig}
          isConnected={false}
          useConnectionOptimization
          channelUuid={REGULAR_CHANNEL_UUID}
        />
      </Provider>
    );

    expect(wrapper.find('button.push-send').prop('disabled')).toBe(true);
    wrapper.unmount();
  });
});

describe('<ConnectedWidget /> click-to-send lazy connection flow', () => {
  let originalWebSocket;
  let originalLocalStorage;
  let createdSockets;

  function installWebSocketMock() {
    createdSockets = [];
    originalWebSocket = global.WebSocket;

    const WebSocketMock = jest.fn(function MockWebSocket(url) {
      this.url = url;
      this.readyState = 0;
      this.send = jest.fn();
      this.close = jest.fn(() => {
        this.readyState = 3;
      });
      this.listeners = {};
      this.addEventListener = jest.fn((event, handler) => {
        this.listeners[event] = this.listeners[event] || [];
        this.listeners[event].push(handler);
      });
      this.removeEventListener = jest.fn((event, handler) => {
        if (this.listeners[event]) {
          this.listeners[event] = this.listeners[event].filter(fn => fn !== handler);
        }
      });
      createdSockets.push(this);
    });
    WebSocketMock.OPEN = 1;
    global.WebSocket = WebSocketMock;
    return WebSocketMock;
  }

  beforeEach(() => {
    jest.useFakeTimers();
    originalLocalStorage = global.localStorage;
    global.localStorage = new LocalStorageMock();
    installWebSocketMock();
  });

  afterEach(() => {
    global.WebSocket = originalWebSocket;
    global.localStorage = originalLocalStorage;
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('lazily connects WebSocket and flushes queued message when clicking send button', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const wrapper = mount(
      <ConnectedWidget
        socketUrl="https://socket.example.test"
        host="https://flows.example.test"
        channelUuid={REGULAR_CHANNEL_UUID}
        useConnectionOptimization
      />,
      { attachTo: container }
    );

    try {
      // No eager WebSocket on mount when optimization is enabled and no recent session exists
      expect(createdSockets).toHaveLength(0);

      // Open chat via launcher
      wrapper.find('.push-launcher').simulate('click');
      wrapper.update();

      // jsdom v9 does not implement HTMLFormElement named-control getters (form.message)
      const formNode = wrapper.find('form.push-sender').getDOMNode();
      formNode.message = formNode.querySelector('[name="message"]');

      // Type message into textarea
      const textarea = wrapper.find('textarea.push-new-message');
      expect(textarea.prop('disabled')).toBe(false);
      textarea.getDOMNode().value = 'Hello optimized world';
      textarea.simulate('change', { target: { value: 'Hello optimized world' } });
      wrapper.update();

      // Send button is rendered and enabled despite socket not connected yet
      const sendButton = wrapper.find('button.push-send');
      expect(sendButton).toHaveLength(1);
      expect(sendButton.prop('disabled')).toBe(false);

      // Trigger real DOM click on submit button (respects HTML disabled attribute)
      sendButton.getDOMNode().click();
      wrapper.update();

      // Lazy WebSocket created once and input cleared
      expect(createdSockets).toHaveLength(1);
      expect(wrapper.find('textarea.push-new-message').prop('value')).toBe('');
      expect(wrapper.find('button.push-send')).toHaveLength(0);

      // Complete handshake and ready_for_message
      const ws = createdSockets[0];
      ws.readyState = 1;
      ws.onopen();

      const registerCalls = ws.send.mock.calls.map(call => JSON.parse(call[0]));
      expect(registerCalls.some(msg => msg.type === 'register')).toBe(true);

      ws.onmessage({
        data: JSON.stringify({
          type: 'ready_for_message',
          data: { history: [] }
        })
      });

      const sentPayloads = ws.send.mock.calls.map(call => JSON.parse(call[0]));
      expect(
        sentPayloads.some(
          msg => msg.type === 'message' && msg.message && msg.message.text === 'Hello optimized world'
        )
      ).toBe(true);

      // Forbidden response disables both input and send button even with optimization enabled
      ws.onmessage({ data: JSON.stringify({ type: 'forbidden' }) });
      wrapper.update();

      expect(wrapper.find('textarea.push-new-message').prop('disabled')).toBe(true);
    } finally {
      wrapper.unmount();
      document.body.removeChild(container);
    }
  });

  it('does not open duplicate WebSockets or emit duplicate messages on rapid submit or whitespace input', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const wrapper = mount(
      <ConnectedWidget
        socketUrl="https://socket.example.test"
        host="https://flows.example.test"
        channelUuid={REGULAR_CHANNEL_UUID}
        useConnectionOptimization
      />,
      { attachTo: container }
    );

    try {
      wrapper.find('.push-launcher').simulate('click');
      wrapper.update();

      // jsdom v9 does not implement HTMLFormElement named-control getters (form.message)
      const formNode = wrapper.find('form.push-sender').getDOMNode();
      formNode.message = formNode.querySelector('[name="message"]');

      // Whitespace-only input does not emit a user message
      const textarea = wrapper.find('textarea.push-new-message');
      textarea.getDOMNode().value = '   ';
      textarea.simulate('change', { target: { value: '   ' } });
      wrapper.update();

      wrapper.find('button.push-send').getDOMNode().click();
      wrapper.update();

      expect(createdSockets).toHaveLength(1);

      // Send a real message while socket is still connecting (does not open second WebSocket)
      textarea.getDOMNode().value = 'First message';
      textarea.simulate('change', { target: { value: 'First message' } });
      wrapper.update();

      const sendButtonNode = wrapper.find('button.push-send').getDOMNode();
      sendButtonNode.click();
      // Second rapid click after form cleared does not duplicate
      sendButtonNode.click();
      wrapper.update();

      expect(createdSockets).toHaveLength(1);

      const ws = createdSockets[0];
      ws.readyState = 1;
      ws.onopen();
      ws.onmessage({
        data: JSON.stringify({
          type: 'ready_for_message',
          data: { history: [] }
        })
      });

      const userMessages = ws.send.mock.calls
        .map(call => JSON.parse(call[0]))
        .filter(msg => msg.type === 'message');

      expect(userMessages).toHaveLength(1);
      expect(userMessages[0].message.text).toBe('First message');
    } finally {
      wrapper.unmount();
      document.body.removeChild(container);
    }
  });
});

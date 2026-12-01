import { connectionOptimization } from '../connectionOptimization';

const OPTIMIZED_CHANNEL_UUID = '8f88bef2-c9ec-45da-a027-b9007f856485';
const REGULAR_CHANNEL_UUID = '11111111-1111-1111-1111-111111111111';

describe('connectionOptimization.isSendButtonDisabled', () => {
  it('enables send button when useConnectionOptimization is true and socket is not connected', () => {
    expect(
      connectionOptimization.isSendButtonDisabled({
        props: {
          useConnectionOptimization: true,
          channelUuid: REGULAR_CHANNEL_UUID,
          isConnected: false,
          disabledInput: false,
          userInput: 'Hello'
        }
      })
    ).toBe(false);
  });

  it('enables send button when channelUuid is allowlisted and socket is not connected', () => {
    expect(
      connectionOptimization.isSendButtonDisabled({
        props: {
          useConnectionOptimization: false,
          channelUuid: OPTIMIZED_CHANNEL_UUID,
          isConnected: false,
          disabledInput: false,
          userInput: 'Hello'
        }
      })
    ).toBe(false);
  });

  it('disables send button when disabledInput is true even with useConnectionOptimization enabled', () => {
    expect(
      connectionOptimization.isSendButtonDisabled({
        props: {
          useConnectionOptimization: true,
          channelUuid: REGULAR_CHANNEL_UUID,
          isConnected: false,
          disabledInput: true,
          userInput: 'Hello'
        }
      })
    ).toBe(true);

    expect(
      connectionOptimization.isSendButtonDisabled({
        props: {
          useConnectionOptimization: false,
          channelUuid: OPTIMIZED_CHANNEL_UUID,
          isConnected: true,
          disabledInput: true,
          userInput: 'Hello'
        }
      })
    ).toBe(true);
  });

  it('disables send button when userInput is "disable" even with useConnectionOptimization enabled', () => {
    expect(
      connectionOptimization.isSendButtonDisabled({
        props: {
          useConnectionOptimization: true,
          channelUuid: REGULAR_CHANNEL_UUID,
          isConnected: false,
          disabledInput: false,
          userInput: 'disable'
        }
      })
    ).toBe(true);
  });

  it('disables send button when optimization is inactive and socket is not connected', () => {
    expect(
      connectionOptimization.isSendButtonDisabled({
        props: {
          useConnectionOptimization: false,
          channelUuid: REGULAR_CHANNEL_UUID,
          isConnected: false,
          disabledInput: false,
          userInput: 'Hello'
        }
      })
    ).toBe(true);
  });

  it('enables send button when optimization is inactive and socket is connected', () => {
    expect(
      connectionOptimization.isSendButtonDisabled({
        props: {
          useConnectionOptimization: false,
          channelUuid: REGULAR_CHANNEL_UUID,
          isConnected: true,
          disabledInput: false,
          userInput: 'Hello'
        }
      })
    ).toBe(false);
  });

  it('disables send button when optimization is inactive, connected, and input is disabled', () => {
    expect(
      connectionOptimization.isSendButtonDisabled({
        props: {
          useConnectionOptimization: false,
          channelUuid: REGULAR_CHANNEL_UUID,
          isConnected: true,
          disabledInput: true,
          userInput: 'Hello'
        }
      })
    ).toBe(true);

    expect(
      connectionOptimization.isSendButtonDisabled({
        props: {
          useConnectionOptimization: false,
          channelUuid: REGULAR_CHANNEL_UUID,
          isConnected: true,
          disabledInput: false,
          userInput: 'disable'
        }
      })
    ).toBe(true);
  });

  it('defaults safely to disabled when props are missing or empty', () => {
    expect(connectionOptimization.isSendButtonDisabled({ props: {} })).toBe(true);
    expect(connectionOptimization.isSendButtonDisabled({})).toBe(true);
  });
});

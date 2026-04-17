import { renderHook, act } from "@testing-library/react";
import { useBotEvents, BotEvent } from "../useBotEvents";

// Mock EventSource
class MockEventSource {
  static instances: MockEventSource[] = [];
  url: string;
  onmessage: ((e: { data: string }) => void) | null = null;
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }

  close() {
    this.closed = true;
  }
}

beforeEach(() => {
  MockEventSource.instances = [];
  (global as unknown as Record<string, unknown>).EventSource = MockEventSource;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("useBotEvents", () => {
  it("opens EventSource on mount", () => {
    renderHook(() => useBotEvents());
    expect(MockEventSource.instances).toHaveLength(1);
    expect(MockEventSource.instances[0].url).toBe("/api/bot?action=events");
  });

  it("calls onEvent with parsed BotEvent on message", () => {
    const handler = jest.fn();
    renderHook(() => useBotEvents(handler));

    const es = MockEventSource.instances[0];
    const event: BotEvent = { type: "status", data: { key: "val" }, timestamp: 123456 };

    act(() => {
      es.onmessage?.({ data: JSON.stringify(event) });
    });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(event);
  });

  it("ignores malformed JSON messages", () => {
    const handler = jest.fn();
    renderHook(() => useBotEvents(handler));

    const es = MockEventSource.instances[0];
    act(() => {
      es.onmessage?.({ data: "not-valid-json{{" });
    });

    expect(handler).not.toHaveBeenCalled();
  });

  it("closes EventSource on unmount", () => {
    const { unmount } = renderHook(() => useBotEvents());
    const es = MockEventSource.instances[0];
    expect(es.closed).toBe(false);
    unmount();
    expect(es.closed).toBe(true);
  });

  it("schedules reconnect after onerror", () => {
    const setTimeoutSpy = jest.spyOn(global, "setTimeout");

    renderHook(() => useBotEvents());
    expect(MockEventSource.instances).toHaveLength(1);

    const es = MockEventSource.instances[0];
    act(() => {
      es.onerror?.();
    });

    // After onerror the hook should close the ES and schedule a reconnect
    expect(es.closed).toBe(true);

    // Verify setTimeout was called with exponential backoff delay (1000ms first)
    const reconnectCall = setTimeoutSpy.mock.calls.find(
      ([, delay]) => delay === 1000
    );
    expect(reconnectCall).toBeDefined();

    setTimeoutSpy.mockRestore();
  });
});

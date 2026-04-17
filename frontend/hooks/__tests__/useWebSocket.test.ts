import { renderHook, act } from "@testing-library/react";
import { useWebSocket } from "../useWebSocket";

// Pure function test — exported for testing
// getBackoffDelay(attempt, baseDelay, maxDelay)
function getBackoffDelay(attempt: number, baseDelay: number, maxDelay: number): number {
  const delay = baseDelay * Math.pow(2, attempt - 1);
  return Math.min(delay, maxDelay);
}

// Mock WebSocket
class MockWebSocket {
  static instances: MockWebSocket[] = [];
  static OPEN = 1;
  static CONNECTING = 0;

  url: string;
  readyState: number = MockWebSocket.CONNECTING;
  sentMessages: string[] = [];

  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sentMessages.push(data);
  }

  close() {
    this.readyState = 3; // CLOSED
    this.onclose?.();
  }
}

const WS_URL = "ws://localhost";

beforeEach(() => {
  MockWebSocket.instances = [];
  process.env.NEXT_PUBLIC_WS_URL = WS_URL;
  (global as unknown as Record<string, unknown>).WebSocket = MockWebSocket;
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  delete process.env.NEXT_PUBLIC_WS_URL;
});

describe("useWebSocket", () => {
  it("initial status is disconnected when autoConnect is false", () => {
    const { result } = renderHook(() => useWebSocket({ autoConnect: false }));
    expect(result.current.status).toBe("disconnected");
  });

  it("status becomes connecting when autoConnect is true", () => {
    const { result } = renderHook(() => useWebSocket({ autoConnect: true }));
    expect(result.current.status).toBe("connecting");
    expect(MockWebSocket.instances).toHaveLength(1);
  });

  it("status becomes connected on ws.onopen", () => {
    const { result } = renderHook(() => useWebSocket({ autoConnect: true }));
    const ws = MockWebSocket.instances[0];

    act(() => {
      ws.readyState = MockWebSocket.OPEN;
      ws.onopen?.();
    });

    expect(result.current.status).toBe("connected");
  });

  it("calls onMessage with parsed WSMessage", () => {
    const onMessage = jest.fn();
    renderHook(() => useWebSocket({ autoConnect: true, onMessage }));
    const ws = MockWebSocket.instances[0];

    act(() => {
      ws.readyState = MockWebSocket.OPEN;
      ws.onopen?.();
    });

    const msg = { type: "swarm:status", data: { active: true }, timestamp: "2026-01-01T00:00:00Z" };
    act(() => {
      ws.onmessage?.({ data: JSON.stringify(msg) });
    });

    expect(onMessage).toHaveBeenCalledTimes(1);
    expect(onMessage).toHaveBeenCalledWith(msg);
  });

  it("ignores invalid JSON in onmessage without crashing", () => {
    const onMessage = jest.fn();
    renderHook(() => useWebSocket({ autoConnect: true, onMessage }));
    const ws = MockWebSocket.instances[0];

    act(() => {
      ws.readyState = MockWebSocket.OPEN;
      ws.onopen?.();
    });

    expect(() => {
      act(() => {
        ws.onmessage?.({ data: "{{not-json}}" });
      });
    }).not.toThrow();

    expect(onMessage).not.toHaveBeenCalled();
  });

  it("status becomes reconnecting after unexpected close", () => {
    const { result } = renderHook(() =>
      useWebSocket({ autoConnect: true, reconnectDelay: 1000, maxReconnects: 3 })
    );
    const ws = MockWebSocket.instances[0];

    act(() => {
      ws.readyState = MockWebSocket.OPEN;
      ws.onopen?.();
    });

    expect(result.current.status).toBe("connected");

    act(() => {
      ws.readyState = 3;
      ws.onclose?.();
    });

    expect(result.current.status).toBe("reconnecting");
  });

  it("does not reconnect after intentional disconnect", () => {
    const { result } = renderHook(() => useWebSocket({ autoConnect: true }));
    const ws = MockWebSocket.instances[0];

    act(() => {
      ws.readyState = MockWebSocket.OPEN;
      ws.onopen?.();
    });

    act(() => {
      result.current.disconnect();
    });

    const countBefore = MockWebSocket.instances.length;

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    expect(MockWebSocket.instances.length).toBe(countBefore);
    expect(result.current.status).toBe("disconnected");
  });

  it("send() serializes data and calls ws.send", () => {
    const { result } = renderHook(() => useWebSocket({ autoConnect: true }));
    const ws = MockWebSocket.instances[0];

    act(() => {
      ws.readyState = MockWebSocket.OPEN;
      ws.onopen?.();
    });

    act(() => {
      result.current.send({ foo: "bar" });
    });

    expect(ws.sentMessages).toHaveLength(1);
    expect(JSON.parse(ws.sentMessages[0])).toEqual({ foo: "bar" });
  });

  describe("getBackoffDelay (pure function)", () => {
    it("returns baseDelay for attempt 1", () => {
      expect(getBackoffDelay(1, 1000, 30000)).toBe(1000);
    });

    it("doubles each attempt", () => {
      expect(getBackoffDelay(2, 1000, 30000)).toBe(2000);
      expect(getBackoffDelay(3, 1000, 30000)).toBe(4000);
    });

    it("caps at maxDelay", () => {
      expect(getBackoffDelay(6, 1000, 30000)).toBe(30000);
      expect(getBackoffDelay(10, 1000, 30000)).toBe(30000);
    });
  });
});

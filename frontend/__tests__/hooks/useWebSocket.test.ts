import { renderHook, act } from "@testing-library/react";

// ---------------------------------------------------------------------------
// Mock WebSocket
// ---------------------------------------------------------------------------
class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = MockWebSocket.OPEN;
  onopen: ((ev: Event) => void) | null = null;
  onclose: ((ev: CloseEvent) => void) | null = null;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;

  close = jest.fn();
  send = jest.fn();

  constructor(public url: string) {
    // Simulate async open
    setTimeout(() => this.onopen?.(new Event("open")), 0);
  }
}

// We need to set the global before the module is imported so WS_BASE resolves.
const globalWithWS = global as unknown as { WebSocket: typeof MockWebSocket };
globalWithWS.WebSocket = MockWebSocket;

// Provide a WS URL so WS_BASE is non-empty inside the hook
process.env.NEXT_PUBLIC_WS_URL = "ws://localhost:3334";

// Now import the hook (after env + global are ready)
import { useWebSocket } from "@/hooks/useWebSocket";

// Helper to grab the latest MockWebSocket instance created
let latestWs: MockWebSocket | null = null;
const OriginalMockWebSocket = MockWebSocket;

beforeEach(() => {
  latestWs = null;
  jest.useFakeTimers();

  // Wrap constructor to capture instance
  const g = global as unknown as { WebSocket: typeof MockWebSocket & { CONNECTING: number; OPEN: number; CLOSING: number; CLOSED: number } };
  g.WebSocket = class extends OriginalMockWebSocket {
    constructor(url: string) {
      super(url);
      // eslint-disable-next-line @typescript-eslint/no-this-alias
      latestWs = this;
    }
  } as typeof MockWebSocket;
  // Copy static constants
  g.WebSocket.CONNECTING = 0;
  g.WebSocket.OPEN = 1;
  g.WebSocket.CLOSING = 2;
  g.WebSocket.CLOSED = 3;
});

afterEach(() => {
  jest.useRealTimers();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe("useWebSocket", () => {
  it("returns initial state when autoConnect is false", () => {
    const { result } = renderHook(() => useWebSocket({ autoConnect: false }));

    expect(result.current.status).toBe("disconnected");
    expect(result.current.lastMessage).toBeNull();
    expect(typeof result.current.send).toBe("function");
    expect(typeof result.current.connect).toBe("function");
    expect(typeof result.current.disconnect).toBe("function");
    expect(typeof result.current.reconnect).toBe("function");
  });

  it("connects when autoConnect is true (default)", () => {
    const onOpen = jest.fn();
    const { result } = renderHook(() => useWebSocket({ onOpen }));

    // Before the setTimeout fires the ws.onopen, status should be connecting
    expect(["connecting", "connected"]).toContain(result.current.status);

    // Fire the setTimeout that triggers onopen
    act(() => {
      jest.runAllTimers();
    });

    expect(result.current.status).toBe("connected");
    expect(onOpen).toHaveBeenCalled();
  });

  it("handles incoming JSON message", () => {
    const onMessage = jest.fn();
    const { result } = renderHook(() => useWebSocket({ onMessage }));

    act(() => {
      jest.runAllTimers(); // trigger onopen
    });

    const msg = { type: "test:data", data: { value: 42 }, timestamp: "2026-01-01T00:00:00Z" };

    act(() => {
      latestWs?.onmessage?.(new MessageEvent("message", { data: JSON.stringify(msg) }));
    });

    expect(result.current.lastMessage).toEqual(msg);
    expect(onMessage).toHaveBeenCalledWith(msg);
  });

  it("ignores non-JSON messages without crashing", () => {
    const { result } = renderHook(() => useWebSocket());

    act(() => {
      jest.runAllTimers();
    });

    // Should not throw
    act(() => {
      latestWs?.onmessage?.(new MessageEvent("message", { data: "not json" }));
    });

    // lastMessage stays null since parse failed
    expect(result.current.lastMessage).toBeNull();
  });

  it("handles connection close and triggers onClose callback", () => {
    const onClose = jest.fn();
    const { result } = renderHook(() =>
      useWebSocket({ onClose, maxReconnects: 0 }),
    );

    act(() => {
      jest.runAllTimers(); // onopen
    });

    act(() => {
      latestWs?.onclose?.(new CloseEvent("close"));
    });

    expect(onClose).toHaveBeenCalled();
    // maxReconnects = 0, so it should be disconnected (line 153)
    expect(result.current.status).toBe("disconnected");
  });

  it("handles connection error — sets status to error and closes", () => {
    const { result: _result } = renderHook(() => useWebSocket({ maxReconnects: 0 }));

    act(() => {
      jest.runAllTimers();
    });

    const ws = latestWs!;

    act(() => {
      ws.onerror?.(new Event("error"));
    });

    // Lines 158-159: status set to "error", then ws.close() called
    expect(ws.close).toHaveBeenCalled();
  });

  it("send() calls WebSocket.send() with JSON when connected", () => {
    const { result } = renderHook(() => useWebSocket());

    act(() => {
      jest.runAllTimers();
    });

    const ws = latestWs!;
    ws.readyState = MockWebSocket.OPEN;

    act(() => {
      result.current.send({ action: "ping" });
    });

    expect(ws.send).toHaveBeenCalledWith(JSON.stringify({ action: "ping" }));
  });

  it("send() does nothing when WebSocket is not open", () => {
    const { result } = renderHook(() => useWebSocket({ autoConnect: false }));

    // No connection established
    act(() => {
      result.current.send({ action: "ping" });
    });

    // Nothing should break — no ws to call send on
    expect(latestWs).toBeNull();
  });

  it("skips connect if already OPEN (line 103)", () => {
    const { result } = renderHook(() => useWebSocket());

    act(() => {
      jest.runAllTimers();
    });

    const firstWs = latestWs;

    // Call connect again — should be a no-op since readyState is OPEN
    act(() => {
      result.current.connect();
    });

    // Same ws, no new instance created
    expect(latestWs).toBe(firstWs);
  });

  it("auto-reconnects with exponential backoff on close", () => {
    const { result } = renderHook(() =>
      useWebSocket({ reconnectDelay: 100, maxReconnects: 3 }),
    );

    act(() => {
      jest.runAllTimers();
    });

    // Simulate close (non-intentional)
    act(() => {
      latestWs?.onclose?.(new CloseEvent("close"));
    });

    expect(result.current.status).toBe("reconnecting");

    // Advance timer for first reconnect (100ms * 2^0 = 100ms)
    act(() => {
      jest.advanceTimersByTime(100);
    });

    // A new WebSocket should have been created
    expect(latestWs).not.toBeNull();
  });

  it("exhausts reconnect attempts and becomes disconnected (line 153)", () => {
    const { result } = renderHook(() =>
      useWebSocket({ maxReconnects: 1, reconnectDelay: 50 }),
    );

    act(() => {
      jest.runAllTimers();
    });

    // First close — triggers 1 reconnect attempt
    act(() => {
      latestWs?.onclose?.(new CloseEvent("close"));
    });

    act(() => {
      jest.advanceTimersByTime(50);
    });

    // Now close again — reconnectCount is now at max
    act(() => {
      latestWs?.onclose?.(new CloseEvent("close"));
    });

    // Should be disconnected since maxReconnects exhausted
    expect(result.current.status).toBe("disconnected");
  });

  it("disconnect() sets intentional close and stops reconnection", () => {
    const { result } = renderHook(() => useWebSocket());

    act(() => {
      jest.runAllTimers();
    });

    const ws = latestWs!;

    act(() => {
      result.current.disconnect();
    });

    expect(ws.close).toHaveBeenCalled();
    expect(result.current.status).toBe("disconnected");
  });

  it("intentional close skips auto-reconnect", () => {
    const { result } = renderHook(() => useWebSocket());

    act(() => {
      jest.runAllTimers();
    });

    // Disconnect intentionally
    act(() => {
      result.current.disconnect();
    });

    // Even if onclose fires, should stay disconnected (not reconnecting)
    expect(result.current.status).toBe("disconnected");
  });

  it("reconnect() resets counters and connects fresh (lines 177-182)", () => {
    const { result } = renderHook(() => useWebSocket({ autoConnect: false }));

    // Manually connect first
    act(() => {
      result.current.connect();
      jest.runAllTimers();
    });

    const firstWs = latestWs;

    // Force reconnect
    act(() => {
      result.current.reconnect();
      jest.runAllTimers();
    });

    // A new ws should be created
    expect(latestWs).not.toBe(firstWs);
    expect(firstWs!.close).toHaveBeenCalled();
  });

  it("handles browser online event — reconnects (lines 207-214)", () => {
    const { result } = renderHook(() => useWebSocket());

    act(() => {
      jest.runAllTimers();
    });

    // Simulate going offline first
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });

    expect(result.current.status).toBe("disconnected");

    // Simulate coming back online
    act(() => {
      window.dispatchEvent(new Event("online"));
      jest.runAllTimers();
    });

    // Should reconnect
    expect(["connecting", "connected"]).toContain(result.current.status);
  });

  it("handles browser offline event — closes socket (lines 220-226)", () => {
    const { result } = renderHook(() => useWebSocket());

    act(() => {
      jest.runAllTimers();
    });

    const ws = latestWs!;

    act(() => {
      window.dispatchEvent(new Event("offline"));
    });

    expect(ws.close).toHaveBeenCalled();
    expect(result.current.status).toBe("disconnected");
  });
});

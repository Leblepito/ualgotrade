/**
 * Unit tests for BinanceDatafeed
 */

import { BinanceDatafeed } from "@/lib/tradingview/datafeed";

class MockWebSocket {
  static instances: MockWebSocket[] = [];
  url: string;
  onmessage: ((event: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;
  readyState = 1;
  closeCalled = false;
  constructor(url: string) { this.url = url; MockWebSocket.instances.push(this); }
  close() { this.closeCalled = true; this.readyState = 3; }
  simulateMessage(data: unknown) { if (this.onmessage) this.onmessage({ data: JSON.stringify(data) }); }
}

beforeEach(() => {
  jest.useFakeTimers();
  MockWebSocket.instances = [];
  (global as unknown as { WebSocket: typeof MockWebSocket }).WebSocket = MockWebSocket;
  (global.fetch as jest.Mock) = jest.fn();
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });
describe("BinanceDatafeed.searchSymbols",()=>{
  it("returns matching symbols case-insensitively",()=>{
    const df=new BinanceDatafeed();
    const onResult=jest.fn();
    df.searchSymbols("btc","","",onResult);
    jest.runAllTimers();
    expect(onResult).toHaveBeenCalledTimes(1);
    const results=onResult.mock.calls[0][0];
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((r: Record<string, unknown>)=>r.symbol==="BTCUSDT")).toBe(true);
    expect(results[0].exchange).toBe("Binance");
  });
  it("returns empty array for non-matching query",()=>{
    const df=new BinanceDatafeed();const onResult=jest.fn();
    df.searchSymbols("ZZZZNOTEXIST","","",onResult);jest.runAllTimers();
    expect(onResult.mock.calls[0][0]).toEqual([]);
  });
  it("matches partial symbols",()=>{
    const df=new BinanceDatafeed();const onResult=jest.fn();
    df.searchSymbols("eth","","",onResult);jest.runAllTimers();
    expect(onResult.mock.calls[0][0].some((r: Record<string, unknown>)=>r.symbol==="ETHUSDT")).toBe(true);
  });
  it("includes correct full_name and description",()=>{
    const df=new BinanceDatafeed();const onResult=jest.fn();
    df.searchSymbols("SOL","","",onResult);jest.runAllTimers();
    const sol=onResult.mock.calls[0][0].find((r: Record<string, unknown>)=>r.symbol==="SOLUSDT");
    expect(sol).toBeDefined();
    expect(sol.full_name).toBe("Binance:SOLUSDT");
    expect(sol.description).toBe("SOL / USDT");
  });
});
describe("resolveSymbol",()=>{
  it("resolves SymbolInfo",async()=>{
    (global.fetch as jest.Mock).mockResolvedValueOnce({ok:true,
      json:async()=>({symbols:[{symbol:"BTCUSDT",filters:[{filterType:"PRICE_FILTER",tickSize:"0.01"}]}]})});
    const df=new BinanceDatafeed();const onR=jest.fn();
    df.resolveSymbol("BTCUSDT",onR,jest.fn());
    await jest.runAllTimersAsync();
    const i=onR.mock.calls[0][0];
    expect(i.ticker).toBe("BTCUSDT");
    expect(i.pricescale).toBe(100);
    expect(i.has_intraday).toBe(true);
    expect(i.session).toBe("24x7");
  });
  it("strips Binance: prefix",async()=>{
    (global.fetch as jest.Mock).mockResolvedValueOnce({ok:true,
      json:async()=>({symbols:[{symbol:"ETHUSDT",filters:[]}]})});
    const df=new BinanceDatafeed();const onR=jest.fn();
    df.resolveSymbol("Binance:ETHUSDT",onR,jest.fn());
    await jest.runAllTimersAsync();
    expect(onR.mock.calls[0][0].ticker).toBe("ETHUSDT");
  });
  it("returns fallback on fetch failure",async()=>{
    (global.fetch as jest.Mock).mockRejectedValueOnce(new Error("x"));
    const df=new BinanceDatafeed();const onR=jest.fn();const onE=jest.fn();
    df.resolveSymbol("BTCUSDT",onR,onE);
    await jest.runAllTimersAsync();
    expect(onR).toHaveBeenCalledTimes(1);
    expect(onR.mock.calls[0][0].pricescale).toBe(100);
  });
  it("fallback pricescale",async()=>{
    (global.fetch as jest.Mock).mockResolvedValueOnce({ok:true,
      json:async()=>({symbols:[{symbol:"X",filters:[]}]})});
    const df=new BinanceDatafeed();const onR=jest.fn();
    df.resolveSymbol("X",onR,jest.fn());
    await jest.runAllTimersAsync();
    expect(onR.mock.calls[0][0].pricescale).toBe(100);
  });
});
describe("getBars",()=>{
  const mkS=(t: string)=>({ticker:t});
  it("transforms kline data",async()=>{
    (global.fetch as jest.Mock).mockResolvedValueOnce({ok:true,
      json:async()=>[{ openTime:1700000000000,open:40000,high:40500,low:39800,close:40200,volume:123.5},
      {openTime:1700003600000,open:40200,high:40800,low:40100,close:40700,volume:98.2}]});
    const df=new BinanceDatafeed();const onR=jest.fn();
    df.getBars(mkS("BTCUSDT"),"60",{from:1700000000,to:1700007200,countBack:300,firstDataRequest:true},onR,jest.fn());
    await jest.runAllTimersAsync();
    expect(onR).toHaveBeenCalledTimes(1);
    const [bars,meta]=onR.mock.calls[0];
    expect(meta.noData).toBe(false);
    expect(bars).toHaveLength(2);
    expect(bars[0].time).toBe(1700000000000);
    expect(bars[0].open).toBe(40000);
    expect(bars[0].time).toBeLessThan(bars[1].time);
  });
  it("returns noData for empty response",async()=>{
    (global.fetch as jest.Mock).mockResolvedValueOnce({ok:true,json:async()=>[]});
    const df=new BinanceDatafeed();const onR=jest.fn();
    df.getBars(mkS("BTCUSDT"),"60",{from:0,to:0,countBack:300,firstDataRequest:true},onR,jest.fn());
    await jest.runAllTimersAsync();
    expect(onR.mock.calls[0][1].noData).toBe(true);
    expect(onR.mock.calls[0][0]).toEqual([]);
  });
  it("calls onError for unsupported resolution",()=>{
    const df=new BinanceDatafeed();const onE=jest.fn();
    df.getBars(mkS("BTCUSDT"),"999",{from:0,to:0,countBack:300,firstDataRequest:true},jest.fn(),onE);
    jest.runAllTimers();
    expect(onE).toHaveBeenCalledTimes(1);
  });
  it("calls onError on fetch failure",async()=>{
    (global.fetch as jest.Mock).mockRejectedValueOnce(new Error("x"));
    const df=new BinanceDatafeed();const onR=jest.fn();const onE=jest.fn();
    df.getBars(mkS("BTCUSDT"),"60",{from:0,to:0,countBack:300,firstDataRequest:true},onR,onE);
    await jest.runAllTimersAsync();
    expect(onE).toHaveBeenCalledTimes(1);
    expect(onR).not.toHaveBeenCalled();
  });
  it("passes startTime and endTime as milliseconds",()=>{
    (global.fetch as jest.Mock).mockResolvedValueOnce({ok:true,json:async()=>[]});
    const df=new BinanceDatafeed();
    df.getBars(mkS("BTCUSDT"),"60",{from:1700000,to:1700100,countBack:300,firstDataRequest:true},jest.fn(),jest.fn());
    const url=(global.fetch as jest.Mock).mock.calls[0][0] as string;
    expect(url).toContain("startTime=1700000000");
    expect(url).toContain("endTime=1700100000");
    expect(url).toContain("action=klines");
    expect(url).toContain("interval=1h");
  });
});
describe("resolution mapping",()=>{
  it("covers all essential resolutions",()=>{
    const df=new BinanceDatafeed();
    const res=["1","3","5","15","30","60","120","240","360","480","720","1D","3D","1W","1M"];
    for(const r of res){
      (global.fetch as jest.Mock).mockResolvedValueOnce({ok:true,json:async()=>[]});
      const onE=jest.fn();
      df.getBars({ticker:"BTCUSDT"},r,{from:0,to:0,countBack:100,firstDataRequest:true},jest.fn(),onE);
      jest.runAllTimers();
      expect(onE).not.toHaveBeenCalled();
    }
  });
});
describe("subscribeBars",()=>{
  it("creates WebSocket and calls onTick",()=>{
    const df=new BinanceDatafeed();const onT=jest.fn();
    df.subscribeBars({ticker:"BTCUSDT"},"60",onT,"g-1");
    expect(MockWebSocket.instances).toHaveLength(1);
    const ws=MockWebSocket.instances[0];
    expect(ws.url).toContain("btcusdt@kline_1h");
    ws.simulateMessage({e:"kline",k:{t:1700000000000,o:"40000",h:"40500",l:"39800",c:"40200",v:"123.5"}});
    expect(onT).toHaveBeenCalledTimes(1);
    const bar=onT.mock.calls[0][0];
    expect(bar.time).toBe(1700000000000);
    expect(bar.open).toBe(40000);
    expect(bar.close).toBe(40200);
  });
  it("ignores non-kline messages",()=>{
    const df=new BinanceDatafeed();const onT=jest.fn();
    df.subscribeBars({ticker:"BTCUSDT"},"60",onT,"g-2");
    MockWebSocket.instances[0].simulateMessage({e:"trade",p:"40000"});
    expect(onT).not.toHaveBeenCalled();
  });
});

describe("unsubscribeBars",()=>{
  it("closes WebSocket and removes sub",()=>{
    const df=new BinanceDatafeed();
    df.subscribeBars({ticker:"BTCUSDT"},"60",jest.fn(),"g-3");
    const ws=MockWebSocket.instances[0];
    expect(ws.closeCalled).toBe(false);
    df.unsubscribeBars("g-3");
    expect(ws.closeCalled).toBe(true);
    expect(ws.onclose).toBeNull();
  });
  it("no-op for unknown guid",()=>{
    const df=new BinanceDatafeed();
    expect(()=>df.unsubscribeBars("unknown")).not.toThrow();
  });
});

describe("destroy",()=>{
  it("closes all active WebSocket subscriptions",()=>{
    const df=new BinanceDatafeed();
    df.subscribeBars({ticker:"BTCUSDT"},"60",jest.fn(),"g-a");
    df.subscribeBars({ticker:"ETHUSDT"},"15",jest.fn(),"g-b");
    expect(MockWebSocket.instances).toHaveLength(2);
    df.destroy();
    for(const ws of MockWebSocket.instances) expect(ws.closeCalled).toBe(true);
  });
});
describe("computePriceScale via resolveSymbol",()=>{
  const cases=[
    {tickSize:"1",expected:1},
    {tickSize:"0.1",expected:10},
    {tickSize:"0.01",expected:100},
    {tickSize:"0.001",expected:1000},
    {tickSize:"0.0001",expected:10000},
    {tickSize:"0.00001",expected:100000},
    {tickSize:"0.000001",expected:1000000},
    {tickSize:"0.0000001",expected:10000000},
    {tickSize:"0.00000001",expected:100000000},
    {tickSize:"10",expected:1},
  ];
  test.each(cases)("tickSize=$tickSize",async({tickSize,expected})=>{
    (global.fetch as jest.Mock).mockResolvedValueOnce({ok:true,
      json:async()=>({symbols:[{symbol:"T",filters:[{filterType:"PRICE_FILTER",tickSize}]}]})});
    const df=new BinanceDatafeed();const onR=jest.fn();
    df.resolveSymbol("T",onR,jest.fn());
    await jest.runAllTimersAsync();
    expect(onR.mock.calls[0][0].pricescale).toBe(expected);
  });
});
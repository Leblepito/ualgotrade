"use client";

import { useCallback, useRef } from "react";
import type { IChartApi, ISeriesApi } from "lightweight-charts";
import type { Drawing, DrawingState } from "@/lib/drawings";
import { generateDrawingId, nextDrawingColor, createDrawingState } from "@/lib/drawings";
import type { DrawingTool } from "@/components/DrawingToolbar";

export function useDrawings(
  chartRef: React.RefObject<IChartApi | null>,
  candleSeriesRef: React.RefObject<ISeriesApi<"Candlestick"> | null>,
  drawingCanvasRef: React.RefObject<HTMLCanvasElement | null>,
  activeTool: DrawingTool,
  drawingState: DrawingState | undefined,
  onDrawingComplete: ((drawing: Drawing) => void) | undefined,
  scheduleDraw: () => void,
) {
  const drawingStateRef = useRef<DrawingState>(drawingState ?? createDrawingState());
  const activeToolRef = useRef(activeTool);
   
  // eslint-disable-next-line react-hooks/refs -- sync ref with latest prop for use inside callbacks
  activeToolRef.current = activeTool;

  // eslint-disable-next-line react-hooks/refs -- sync ref with latest prop for use inside callbacks
  if (drawingState) drawingStateRef.current = drawingState;
  const tempDrawingRef = useRef<Drawing | null>(null);

  const handleDrawingMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const tool = activeToolRef.current;
    if (tool === "cursor" || !tool) return;

    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    if (!chart || !candleSeries) return;

    const canvas = drawingCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const timeScale = chart.timeScale();
    const time = timeScale.coordinateToTime(x);
    const price = candleSeries.coordinateToPrice(y);
    if (time == null || price == null) return;

    const color = nextDrawingColor();
    const point = { price: Number(price), time: Number(time) };

    if (tool === "horizontal_line") {
      const drawing: Drawing = {
        id: generateDrawingId(),
        type: "horizontal_line",
        color,
        points: [point],
        price: Number(price),
      };
      onDrawingComplete?.(drawing);
      scheduleDraw();
      return;
    }

    tempDrawingRef.current = {
      id: generateDrawingId(),
      type: tool as Drawing["type"],
      color,
      points: [point, point],
    };
    scheduleDraw();
  }, [chartRef, candleSeriesRef, drawingCanvasRef, onDrawingComplete, scheduleDraw]);

  const handleDrawingMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!tempDrawingRef.current) return;
    const chart = chartRef.current;
    const candleSeries = candleSeriesRef.current;
    if (!chart || !candleSeries) return;

    const canvas = drawingCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const timeScale = chart.timeScale();
    const time = timeScale.coordinateToTime(x);
    const price = candleSeries.coordinateToPrice(y);
    if (time == null || price == null) return;

    tempDrawingRef.current.points[1] = { price: Number(price), time: Number(time) };
    scheduleDraw();
  }, [chartRef, candleSeriesRef, drawingCanvasRef, scheduleDraw]);

  const handleDrawingMouseUp = useCallback(() => {
    if (!tempDrawingRef.current) return;
    const drawing = tempDrawingRef.current;
    tempDrawingRef.current = null;
    onDrawingComplete?.(drawing);
    scheduleDraw();
  }, [onDrawingComplete, scheduleDraw]);

  return {
    drawingStateRef,
    tempDrawingRef,
    handleDrawingMouseDown,
    handleDrawingMouseMove,
    handleDrawingMouseUp,
  };
}

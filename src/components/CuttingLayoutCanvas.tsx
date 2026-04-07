import {
  forwardRef,
  useEffect,
  useRef,
  type MutableRefObject,
  type Ref,
} from "react";
import type { OptimizationResult } from "@/engine/types";
import { renderCuttingLayoutToCanvas } from "@/lib/cuttingLayoutDraw";

export interface CuttingLayoutCanvasProps {
  result: OptimizationResult;
  maxWidth: number;
  /** 0.5–2.5 typical; scales layout for workshop review */
  zoom?: number;
  className?: string;
}

function assignRef<T>(ref: Ref<T> | null | undefined, value: T | null): void {
  if (typeof ref === "function") ref(value);
  else if (ref && "current" in ref)
    (ref as MutableRefObject<T | null>).current = value;
}

export const CuttingLayoutCanvas = forwardRef<
  HTMLCanvasElement,
  CuttingLayoutCanvasProps
>(function CuttingLayoutCanvas(
  { result, maxWidth, zoom = 1, className },
  forwardedRef
) {
  const innerRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = innerRef.current;
    if (!canvas || maxWidth < 80) return;
    renderCuttingLayoutToCanvas(canvas, {
      result,
      maxWidth,
      zoom,
      variant: "screen",
      dpr: Math.min(window.devicePixelRatio || 1, 2),
    });
  }, [result, maxWidth, zoom]);

  return (
    <canvas
      ref={(el) => {
        innerRef.current = el;
        assignRef(forwardedRef, el);
      }}
      className={className}
      style={{ maxWidth: "100%", height: "auto", display: "block" }}
    />
  );
});

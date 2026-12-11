"use client";

// Pointer Lock (SPEC 5.2). unadjustedMovement 가 되면 raw 모드, 안 되면 manual 모드.

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { CursorMode } from "@/core/drill/cursor";

export function usePointerLock(
  targetRef: RefObject<HTMLElement | null>,
  onMove: (dx: number, dy: number) => void,
) {
  const [locked, setLocked] = useState(false);
  const [mode, setMode] = useState<CursorMode | null>(null);
  const onMoveRef = useRef(onMove);
  useEffect(() => {
    onMoveRef.current = onMove;
  });

  useEffect(() => {
    const onChange = () => setLocked(document.pointerLockElement === targetRef.current);
    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement === targetRef.current) onMoveRef.current(e.movementX, e.movementY);
    };
    document.addEventListener("pointerlockchange", onChange);
    document.addEventListener("mousemove", onMouseMove);
    return () => {
      document.removeEventListener("pointerlockchange", onChange);
      document.removeEventListener("mousemove", onMouseMove);
    };
  }, [targetRef]);

  /** 사용자 클릭 핸들러 안에서 불러야 한다 (브라우저 규칙). 정해진 모드를 돌려준다 */
  const request = useCallback(async (): Promise<CursorMode> => {
    const el = targetRef.current;
    if (!el) throw new Error("Pointer Lock 대상 요소가 없습니다");
    try {
      const p: unknown = el.requestPointerLock({ unadjustedMovement: true });
      if (!(p instanceof Promise)) {
        // Promise 를 안 돌려주는 브라우저는 옵션 지원 여부를 알 수 없다 → manual
        setMode("manual");
        return "manual";
      }
      await p;
      setMode("raw");
      return "raw";
    } catch (e) {
      if (e instanceof DOMException && e.name === "NotSupportedError") {
        await el.requestPointerLock();
        setMode("manual");
        return "manual";
      }
      throw e;
    }
  }, [targetRef]);

  const exit = useCallback(() => {
    if (document.pointerLockElement) document.exitPointerLock();
  }, []);

  return { locked, mode, request, exit };
}

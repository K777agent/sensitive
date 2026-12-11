"use client";

// Pointer Lock + 전체 화면 (SPEC 5.1b, 5.2).
// unadjustedMovement 가 되면 raw 모드, 안 되면 manual 모드.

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

  /**
   * 사용자 클릭 핸들러 안에서 불러야 한다 (브라우저 규칙).
   * fullscreenEl 을 주면 그 요소를 전체 화면으로 만든다 (실패해도 잠금은 계속 시도).
   * 정해진 커서 모드를 돌려준다.
   */
  const request = useCallback(
    async (fullscreenEl?: HTMLElement | null): Promise<CursorMode> => {
      const el = targetRef.current;
      if (!el) throw new Error("Pointer Lock 대상 요소가 없습니다");
      // 전체 화면과 잠금 요청을 같은 클릭 안에서 동시에 시작해야 둘 다 허용된다
      const fullscreen =
        fullscreenEl && document.fullscreenElement !== fullscreenEl && fullscreenEl.requestFullscreen
          ? fullscreenEl.requestFullscreen().catch(() => undefined)
          : Promise.resolve();
      let m: CursorMode;
      try {
        const p: unknown = el.requestPointerLock({ unadjustedMovement: true });
        if (p instanceof Promise) {
          await p;
          m = "raw";
        } else {
          // Promise 를 안 돌려주는 브라우저는 옵션 지원 여부를 알 수 없다 → manual
          m = "manual";
        }
      } catch (e) {
        if (!(e instanceof DOMException && e.name === "NotSupportedError")) throw e;
        await el.requestPointerLock();
        m = "manual";
      }
      await fullscreen;
      setMode(m);
      return m;
    },
    [targetRef],
  );

  /** 잠금만 푼다 (전체 화면은 유지) */
  const exit = useCallback(() => {
    if (document.pointerLockElement) document.exitPointerLock();
  }, []);

  /** 잠금과 전체 화면을 모두 푼다 */
  const exitAll = useCallback(() => {
    if (document.pointerLockElement) document.exitPointerLock();
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }, []);

  return { locked, mode, request, exit, exitAll };
}

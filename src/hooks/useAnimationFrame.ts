"use client";

// 드릴 루프: active 인 동안 매 프레임 callback(dtMs, rawDtMs) 호출.
// dtMs 는 시뮬레이션용(긴 공백을 잘라냄), rawDtMs 는 프레임 측정용 실제 간격.

import { useEffect, useRef } from "react";

/** 탭 전환 등으로 생긴 긴 공백은 한 프레임에 몰아서 계산하지 않는다 */
const MAX_FRAME_MS = 100;

export function useAnimationFrame(callback: (dtMs: number, rawDtMs: number) => void, active: boolean) {
  const cbRef = useRef(callback);
  useEffect(() => {
    cbRef.current = callback;
  });

  useEffect(() => {
    if (!active) return;
    let id = 0;
    let last: number | null = null;
    const loop = (now: number) => {
      if (last !== null) cbRef.current(Math.min(MAX_FRAME_MS, now - last), now - last);
      last = now;
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [active]);
}

"use client";

// 임시 시험용 드릴 캔버스 (SPEC 7.3 /dev). 실제 화면은 Antigravity 가 만든다.
// 시작하면 컨테이너 전체를 전체 화면으로 바꾸고 마우스를 잠근다 (SPEC 5.1b).
// 같은 캔버스를 계속 쓰면서 props(후보 DPI·드릴·시드)만 바꿔 다음 과제를 진행한다
// — 캔버스를 다시 만들면 전체 화면이 풀리기 때문.

import { useRef, useState, type ReactNode } from "react";
import { usePointerLock } from "@/hooks/usePointerLock";
import { useAnimationFrame } from "@/hooks/useAnimationFrame";
import { cursorScale, moveCursor, type CursorMode, type Point } from "@/core/drill/cursor";
import {
  aimClick, aimFinished, aimResult, aimTick, createAim, DEFAULT_AIM_CONFIG, targetRadius,
  type AimConfig, type AimResult, type AimState,
} from "@/core/drill/aim";
import {
  createKiting, DEFAULT_KITING_CONFIG, kitingAttack, kitingFinished, kitingMove, kitingResult, kitingTick,
  type KitingConfig, type KitingResult, type KitingState,
} from "@/core/drill/kiting";
import { candidateScore, type DrillKind } from "@/core/drill/score";
import { recentFps, summarizeFrames, type FrameStats } from "@/core/drill/frames";

export interface DrillOutcome {
  kind: DrillKind;
  candidateDpi: number;
  mode: CursorMode;
  seed: number;
  aim?: AimResult;
  kiting?: KitingResult;
  score: number;
  /** 프레임 측정 (SPEC 5.6) */
  frames: FrameStats | null;
}

export interface OverlayControls {
  /** 클릭 핸들러에서 부른다: 전체 화면 + 잠금 후 드릴 시작 (일시정지 중이면 이어 하기) */
  start: () => void;
  paused: boolean;
  phase: Phase;
  mode: CursorMode | null;
  /** 전체 화면과 잠금 해제 */
  exitFullscreen: () => void;
}

interface Props {
  kind: DrillKind;
  actualDpi: number;
  candidateDpi: number;
  /** Windows 포인터 속도 배율 */
  osMultiplier: number;
  durationMs: number;
  seed: number;
  /** 에임 드릴 설정 덮어쓰기 (/dev 조절용) */
  aimTuning?: AimTuning;
  /** 캔버스 위 안내 한 줄 (예: 라운드·후보) */
  label?: string;
  onDone: (o: DrillOutcome) => void;
  /** 드릴 중이 아닐 때 캔버스 위에 띄울 내용 */
  overlay: (c: OverlayControls) => ReactNode;
}

type Sim =
  | { kind: "aim"; cfg: AimConfig; state: AimState; cursor: Point; scale: number; mode: CursorMode; candidateDpi: number; seed: number; label?: string; frames: Frames }
  | { kind: "kiting"; cfg: KitingConfig; state: KitingState; cursor: Point; scale: number; mode: CursorMode; candidateDpi: number; seed: number; label?: string; frames: Frames };

export type Phase = "ready" | "running" | "done";

/** 프레임 간격 기록 + HUD 용 요약 캐시 (매 프레임 정렬하지 않도록 30프레임마다 갱신) */
interface Frames {
  intervals: number[];
  live: FrameStats | null;
}

export type AimTuning = Partial<Pick<AimConfig, "spawnIntervalMs" | "targetLifeMs" | "minRadiusRatio" | "maxRadiusRatio">>;

export function DrillCanvas(props: Props) {
  const { kind, actualDpi, candidateDpi, osMultiplier, durationMs, seed, label, onDone, overlay, aimTuning } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sim = useRef<Sim | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [error, setError] = useState<string | null>(null);

  const { locked, mode, request, exit, exitAll } = usePointerLock(canvasRef, (dx, dy) => {
    const s = sim.current;
    if (!s || phase !== "running") return;
    s.cursor = moveCursor(s.cursor, dx, dy, s.scale, s.cfg);
  });

  const running = phase === "running" && locked;
  const paused = phase === "running" && !locked;

  async function start() {
    setError(null);
    const canvas = canvasRef.current;
    if (!canvas) return;
    let m: CursorMode;
    try {
      m = await request(containerRef.current);
    } catch (e) {
      setError(`마우스 잠금 실패: ${(e as Error).message}`);
      return;
    }
    if (phase === "running") return; // 일시정지에서 이어 하기

    // 전체 화면 전환 뒤 크기가 바뀌므로 한 프레임 기다렸다가 잰다
    await new Promise<void>((r) => requestAnimationFrame(() => r()));
    // 캔버스를 실제 화면 픽셀 1:1 로 맞춘다 (DPI 흉내가 정확하도록)
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.round(rect.width * dpr);
    const height = Math.round(rect.height * dpr);
    canvas.width = width;
    canvas.height = height;
    const cursor = { x: width / 2, y: height / 2 };
    const scale = cursorScale(candidateDpi, actualDpi, m, osMultiplier);
    const common = { cursor, scale, mode: m, candidateDpi, seed, label, frames: { intervals: [], live: null } as Frames };
    if (kind === "aim") {
      const cfg = { ...DEFAULT_AIM_CONFIG, ...aimTuning, width, height, durationMs };
      sim.current = { kind, cfg, state: createAim(seed), ...common };
    } else {
      const cfg = { ...DEFAULT_KITING_CONFIG, width, height, durationMs };
      sim.current = { kind, cfg, state: createKiting(seed, cfg), ...common };
    }
    setPhase("running");
  }

  function finish(s: Sim) {
    setPhase("done");
    exit(); // 잠금만 푼다: 다음 과제를 위해 전체 화면은 유지
    const base = { kind: s.kind, candidateDpi: s.candidateDpi, mode: s.mode, seed: s.seed, frames: summarizeFrames(s.frames.intervals) };
    if (s.kind === "aim") {
      const aim = aimResult(s.state);
      onDone({ ...base, aim, score: candidateScore({ aim }) });
    } else {
      const kiting = kitingResult(s.state);
      onDone({ ...base, kiting, score: candidateScore({ kiting }) });
    }
  }

  function onMouseDown(e: React.MouseEvent) {
    const s = sim.current;
    if (!s || !running) return;
    if (s.kind === "aim") {
      if (e.button === 0) s.state = aimClick(s.state, s.cfg, s.cursor);
    } else if (e.button === 0) {
      s.state = kitingAttack(s.state, s.cfg, s.cursor);
    } else if (e.button === 2) {
      s.state = kitingMove(s.state, s.cfg, s.cursor);
    }
  }

  useAnimationFrame((dt, rawDt) => {
    const s = sim.current;
    const ctx = canvasRef.current?.getContext("2d");
    if (!s || !ctx) return;
    const fr = s.frames;
    fr.intervals.push(rawDt);
    if (fr.intervals.length % 30 === 0) fr.live = summarizeFrames(fr.intervals);
    if (s.kind === "aim") {
      s.state = aimTick(s.state, s.cfg, dt);
      drawAim(ctx, s);
      if (aimFinished(s.state, s.cfg)) finish(s);
    } else {
      s.state = kitingTick(s.state, s.cfg, dt);
      drawKiting(ctx, s);
      if (kitingFinished(s.state, s.cfg)) finish(s);
    }
  }, running);

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        className="relative bg-zinc-950 [&:fullscreen_canvas]:h-screen [&:fullscreen_canvas]:rounded-none [&:fullscreen_canvas]:border-0"
      >
        <canvas
          ref={canvasRef}
          className="block h-[540px] w-full rounded border border-zinc-700 bg-zinc-950"
          onMouseDown={onMouseDown}
          onContextMenu={(e) => e.preventDefault()}
        />
        {!running && (
          <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/80 p-6 text-zinc-100">
            <div className="max-h-full max-w-3xl overflow-auto">
              <OverlaySlot render={overlay} controls={{ start, paused, phase, mode, exitFullscreen: exitAll }} />
              {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
            </div>
          </div>
        )}
      </div>
      <p className="text-sm text-zinc-400">
        커서 모드: <b>{mode ?? "-"}</b>
        {mode === "manual" && " — 이 브라우저는 raw 입력을 지원하지 않습니다. 마우스 DPI를 후보값으로 직접 바꾸고 하세요."}
        {" · "}Esc 로 일시정지 · 카이팅: 우클릭 이동, 좌클릭(적 위) 공격
      </p>
    </div>
  );
}

function frameLine(f: Frames): string {
  const fps = recentFps(f.intervals);
  const live = f.live;
  return `FPS ${fps === null ? "-" : fps.toFixed(0)}` +
    (live ? `  주사율 ${live.refreshFps.toFixed(0)}Hz  끊김 ${live.dropped}  최장 ${live.maxFrameMs.toFixed(1)}ms` : "");
}

function OverlaySlot({ render, controls }: { render: Props["overlay"]; controls: OverlayControls }) {
  return <>{render(controls)}</>;
}

// ---- 그리기 ----

function clear(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#09090b";
  ctx.fillRect(0, 0, w, h);
}

function drawCursor(ctx: CanvasRenderingContext2D, p: Point) {
  ctx.strokeStyle = "#fafafa";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x - 8, p.y);
  ctx.lineTo(p.x + 8, p.y);
  ctx.moveTo(p.x, p.y - 8);
  ctx.lineTo(p.x, p.y + 8);
  ctx.stroke();
}

function hud(ctx: CanvasRenderingContext2D, lines: string[]) {
  ctx.fillStyle = "#a1a1aa";
  ctx.font = "16px ui-monospace, monospace";
  lines.forEach((l, i) => ctx.fillText(l, 12, 24 + i * 20));
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
}

function drawAim(ctx: CanvasRenderingContext2D, s: Extract<Sim, { kind: "aim" }>) {
  const { cfg, state } = s;
  clear(ctx, cfg.width, cfg.height);
  for (const t of state.targets) {
    ctx.fillStyle = "#f59e0b";
    circle(ctx, t.x, t.y, targetRadius(t, state.timeMs, cfg));
    ctx.fill();
  }
  const r = aimResult(state);
  hud(ctx, [
    ...(s.label ? [s.label] : []),
    frameLine(s.frames),
    `남은 시간 ${((cfg.durationMs - state.timeMs) / 1000).toFixed(1)}s`,
    `적중 ${r.hits}  빗나감 ${r.misses}  놓침 ${r.expired}  적중률 ${(r.accuracy * 100).toFixed(0)}%`,
  ]);
  drawCursor(ctx, s.cursor);
}

function drawKiting(ctx: CanvasRenderingContext2D, s: Extract<Sim, { kind: "kiting" }>) {
  const { cfg, state } = s;
  clear(ctx, cfg.width, cfg.height);
  // 사거리
  ctx.strokeStyle = "#1e3a8a";
  ctx.lineWidth = 1;
  circle(ctx, state.player.x, state.player.y, cfg.attackRange);
  ctx.stroke();
  // 이동 목표
  if (state.moveTo) {
    ctx.strokeStyle = "#22c55e";
    circle(ctx, state.moveTo.x, state.moveTo.y, 6);
    ctx.stroke();
  }
  // 적
  for (const e of state.enemies) {
    ctx.fillStyle = e.id === state.attackTargetId ? "#fb7185" : "#dc2626";
    circle(ctx, e.x, e.y, cfg.enemyRadius);
    ctx.fill();
    ctx.fillStyle = "#fafafa";
    for (let i = 0; i < e.hp; i++) ctx.fillRect(e.x - 10 + i * 8, e.y - cfg.enemyRadius - 8, 6, 3);
  }
  // 플레이어 (쿨다운 중이면 어둡게)
  ctx.fillStyle = state.timeMs >= state.attackReadyAt ? "#3b82f6" : "#1e40af";
  circle(ctx, state.player.x, state.player.y, cfg.playerRadius);
  ctx.fill();
  hud(ctx, [
    ...(s.label ? [s.label] : []),
    frameLine(s.frames),
    `남은 시간 ${((cfg.durationMs - state.timeMs) / 1000).toFixed(1)}s`,
    `적중 ${state.hits}  처치 ${state.kills}  피해 ${state.damageTaken}  잘못 클릭 ${state.misclicks}`,
  ]);
  drawCursor(ctx, s.cursor);
}

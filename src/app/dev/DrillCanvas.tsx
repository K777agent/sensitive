"use client";

// 임시 시험용 드릴 캔버스 (SPEC 7.3 /dev). 실제 화면은 Antigravity 가 만든다.

import { useRef, useState } from "react";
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

export interface DrillOutcome {
  kind: DrillKind;
  candidateDpi: number;
  mode: CursorMode;
  seed: number;
  aim?: AimResult;
  kiting?: KitingResult;
  score: number;
}

interface Props {
  kind: DrillKind;
  actualDpi: number;
  candidateDpi: number;
  durationMs: number;
  seed: number;
  onDone: (o: DrillOutcome) => void;
}

type Sim =
  | { kind: "aim"; cfg: AimConfig; state: AimState; cursor: Point; scale: number; mode: CursorMode; candidateDpi: number; seed: number }
  | { kind: "kiting"; cfg: KitingConfig; state: KitingState; cursor: Point; scale: number; mode: CursorMode; candidateDpi: number; seed: number };

type Phase = "ready" | "running" | "done";

export function DrillCanvas({ kind, actualDpi, candidateDpi, durationMs, seed, onDone }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sim = useRef<Sim | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [mode, setMode] = useState<CursorMode | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { locked, request, exit } = usePointerLock(canvasRef, (dx, dy) => {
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
      m = await request();
    } catch (e) {
      setError(`마우스 잠금 실패: ${(e as Error).message}`);
      return;
    }
    setMode(m);
    if (phase === "running") return; // 일시정지에서 이어 하기

    // 캔버스를 실제 화면 픽셀 1:1 로 맞춘다 (DPI 흉내가 정확하도록)
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.round(rect.width * dpr);
    const height = Math.round(rect.height * dpr);
    canvas.width = width;
    canvas.height = height;
    const cursor = { x: width / 2, y: height / 2 };
    const scale = cursorScale(candidateDpi, actualDpi, m);
    if (kind === "aim") {
      const cfg = { ...DEFAULT_AIM_CONFIG, width, height, durationMs };
      sim.current = { kind, cfg, state: createAim(seed), cursor, scale, mode: m, candidateDpi, seed };
    } else {
      const cfg = { ...DEFAULT_KITING_CONFIG, width, height, durationMs };
      sim.current = { kind, cfg, state: createKiting(seed, cfg), cursor, scale, mode: m, candidateDpi, seed };
    }
    setPhase("running");
  }

  function finish(s: Sim) {
    setPhase("done");
    exit();
    const base = { kind: s.kind, candidateDpi: s.candidateDpi, mode: s.mode, seed: s.seed };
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

  useAnimationFrame((dt) => {
    const s = sim.current;
    const ctx = canvasRef.current?.getContext("2d");
    if (!s || !ctx) return;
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
      <div className="relative">
        <canvas
          ref={canvasRef}
          className="block h-[540px] w-full rounded border border-zinc-700 bg-zinc-950"
          onMouseDown={onMouseDown}
          onContextMenu={(e) => e.preventDefault()}
        />
        {!running && (
          <button
            onClick={start}
            className="absolute inset-0 m-auto h-12 w-64 rounded bg-sky-600 font-semibold text-white hover:bg-sky-500"
          >
            {paused ? "이어 하기 (클릭)" : phase === "done" ? "다시 하기" : "시작 (클릭)"}
          </button>
        )}
      </div>
      <p className="text-sm text-zinc-400">
        커서 모드: <b>{mode ?? "-"}</b>
        {mode === "manual" && " — 이 브라우저는 raw 입력을 지원하지 않습니다. 마우스 DPI를 후보값으로 직접 바꾸고 하세요."}
        {" · "}Esc 로 잠금 해제(일시정지)
        {kind === "kiting" && " · 우클릭 이동, 좌클릭(적 위) 공격"}
      </p>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );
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
    `남은 시간 ${((cfg.durationMs - state.timeMs) / 1000).toFixed(1)}s`,
    `적중 ${state.hits}  처치 ${state.kills}  피해 ${state.damageTaken}  잘못 클릭 ${state.misclicks}`,
  ]);
  drawCursor(ctx, s.cursor);
}

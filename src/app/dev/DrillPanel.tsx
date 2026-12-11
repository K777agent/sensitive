"use client";

// 드릴 한 판 단독 시험 (후보 DPI 를 손으로 넣음).

import { useState } from "react";
import { DrillCanvas, type AimTuning, type DrillOutcome } from "./DrillCanvas";
import { DEFAULT_AIM_CONFIG } from "@/core/drill/aim";
import type { DrillKind } from "@/core/drill/score";
import { pointerSpeedMultiplier } from "@/core/aos";
import { NumField, PointerSpeedField } from "./fields";

export function DrillPanel() {
  const [kind, setKind] = useState<DrillKind>("aim");
  const [actualDpi, setActualDpi] = useState("800");
  const [candidateDpi, setCandidateDpi] = useState("800");
  const [pointerSpeed, setPointerSpeed] = useState(6);
  const [seconds, setSeconds] = useState("30");
  const [seed, setSeed] = useState("1");
  const [outcomes, setOutcomes] = useState<DrillOutcome[]>([]);
  // 에임 조절 (SPEC 5.3 기본값에서 시작)
  const [maxPct, setMaxPct] = useState(String(DEFAULT_AIM_CONFIG.maxRadiusRatio * 100));
  const [minPct, setMinPct] = useState(String(DEFAULT_AIM_CONFIG.minRadiusRatio * 100));
  const [lifeSec, setLifeSec] = useState(String(DEFAULT_AIM_CONFIG.targetLifeMs / 1000));
  const [intervalSec, setIntervalSec] = useState(String(DEFAULT_AIM_CONFIG.spawnIntervalMs / 1000));

  const tuningOk =
    [maxPct, minPct, lifeSec, intervalSec].every((v) => Number(v) > 0) &&
    Number(minPct) <= Number(maxPct) && Number(maxPct) < 50;
  const aimTuning: AimTuning = {
    maxRadiusRatio: Number(maxPct) / 100,
    minRadiusRatio: Number(minPct) / 100,
    targetLifeMs: Number(lifeSec) * 1000,
    spawnIntervalMs: Number(intervalSec) * 1000,
  };

  const valid =
    [actualDpi, candidateDpi, seconds].every((v) => Number(v) > 0) && Number.isInteger(Number(seed)) && tuningOk;

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">드릴 한 판 (수동)</h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="block text-zinc-400">종류</span>
          <select value={kind} onChange={(e) => setKind(e.target.value as DrillKind)} className="rounded bg-zinc-800 px-2 py-1">
            <option value="aim">에임</option>
            <option value="kiting">카이팅</option>
          </select>
        </label>
        <NumField label="실제 DPI" value={actualDpi} onChange={setActualDpi} />
        <NumField label="후보 DPI" value={candidateDpi} onChange={setCandidateDpi} />
        <PointerSpeedField value={pointerSpeed} onChange={setPointerSpeed} />
        <NumField label="제한 시간(초)" value={seconds} onChange={setSeconds} />
        <NumField label="시드" value={seed} onChange={setSeed} />
        <button
          onClick={() => setSeed(String(Math.floor(Math.random() * 1e9)))}
          className="rounded bg-zinc-700 px-3 py-1 text-sm hover:bg-zinc-600"
        >
          시드 무작위
        </button>
      </div>
      {kind === "aim" && (
        <div className="flex flex-wrap items-end gap-3 rounded border border-zinc-800 p-3">
          <span className="w-full text-sm text-zinc-400">에임 조절 — 크기는 화면 높이 대비 % (1080p에서 1% ≈ 11px)</span>
          <NumField label="최대 크기 %" value={maxPct} onChange={setMaxPct} />
          <NumField label="최소 크기 %" value={minPct} onChange={setMinPct} />
          <NumField label="수명(초)" value={lifeSec} onChange={setLifeSec} />
          <NumField label="생성 간격(초)" value={intervalSec} onChange={setIntervalSec} />
        </div>
      )}
      <p className="text-sm text-zinc-500">
        같은 시드면 같은 과제가 나옵니다. 후보 DPI만 바꿔 두 번 해 보고 점수를 비교하세요.
      </p>
      {valid ? (
        <DrillCanvas
          kind={kind}
          actualDpi={Number(actualDpi)}
          candidateDpi={Number(candidateDpi)}
          osMultiplier={pointerSpeedMultiplier(pointerSpeed)}
          durationMs={Number(seconds) * 1000}
          seed={Number(seed)}
          aimTuning={aimTuning}
          onDone={(o) => setOutcomes((prev) => [o, ...prev])}
          overlay={({ start, paused, phase, exitFullscreen }) => (
            <div className="flex gap-3">
              <button onClick={start} className="rounded bg-sky-600 px-6 py-3 font-semibold hover:bg-sky-500">
                {paused ? "이어 하기" : phase === "done" ? "다시 하기" : "시작 (전체 화면)"}
              </button>
              <button onClick={exitFullscreen} className="rounded bg-zinc-700 px-4 py-3 hover:bg-zinc-600">
                전체 화면 끄기
              </button>
            </div>
          )}
        />
      ) : (
        <p className="text-sm text-red-400">
          DPI·시간은 0보다 크고, 시드는 정수여야 합니다. 에임 조절: 최소 ≤ 최대 &lt; 50%.
        </p>
      )}
      {outcomes.length > 0 && (
        <table className="w-full text-left text-sm">
          <thead className="text-zinc-400">
            <tr><th>종류</th><th>후보 DPI</th><th>모드</th><th>시드</th><th>점수</th><th>프레임</th><th>상세</th></tr>
          </thead>
          <tbody>
            {outcomes.map((o, i) => (
              <tr key={i} className="border-t border-zinc-800">
                <td>{o.kind}</td>
                <td>{o.candidateDpi}</td>
                <td>{o.mode}</td>
                <td>{o.seed}</td>
                <td className="font-semibold">{o.score.toFixed(1)}</td>
                <td><FrameSummary f={o.frames} /></td>
                <td className="text-zinc-400"><OutcomeDetail o={o} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

/** 프레임 측정 결과 한 줄 (SPEC 5.6) */
export function FrameSummary({ f }: { f: DrillOutcome["frames"] }) {
  if (!f) return <span className="text-zinc-500">-</span>;
  return (
    <span className={f.ok ? "text-green-400" : "text-red-400"}>
      {f.ok ? "통과" : "미달"} · 평균 {f.avgFps.toFixed(0)} / 1% low {f.low1Fps.toFixed(0)} fps · 주사율 {f.refreshFps.toFixed(0)}Hz ·
      끊김 {f.dropped}/{f.frames} · 최장 {f.maxFrameMs.toFixed(1)}ms
    </span>
  );
}

export function OutcomeDetail({ o }: { o: Pick<DrillOutcome, "aim" | "kiting"> }) {
  return (
    <>
      {o.aim &&
        `에임: 적중 ${o.aim.hits} · 빗나감 ${o.aim.misses} · 놓침 ${o.aim.expired} · 적중률 ${(o.aim.accuracy * 100).toFixed(0)}% · 반응 ${o.aim.avgReactionSec.toFixed(3)}s `}
      {o.kiting &&
        `카이팅: 적중 ${o.kiting.hits} · 처치 ${o.kiting.kills} · 피해 ${o.kiting.damageTaken} · 잘못 클릭 ${o.kiting.misclicks}`}
    </>
  );
}

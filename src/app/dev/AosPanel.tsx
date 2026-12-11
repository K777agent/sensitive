"use client";

// AOS 자동 진행 시험 (useAosSession). 처음 설정만 넣으면 라운드마다 후보 DPI 가 자동으로 바뀐다.

import { useState } from "react";
import { useAosSession } from "@/hooks/useAosSession";
import { defaultDpiStep } from "@/core/aos";
import { ValidationError } from "@/core/validate";
import { AOS_GAMES, type AosGameId } from "@/core/games";
import type { DrillChoice } from "@/core/drill/score";
import { DrillCanvas, type DrillOutcome } from "./DrillCanvas";
import { FrameSummary, OutcomeDetail } from "./DrillPanel";
import { NumField, PointerSpeedField } from "./fields";

const DRILL_NAME = { aim: "에임", kiting: "카이팅" } as const;

export function AosPanel() {
  const a = useAosSession();
  const [gameId, setGameId] = useState<AosGameId>("lol");
  const [actualDpi, setActualDpi] = useState("820");
  const [step, setStep] = useState("");
  const [pointerSpeed, setPointerSpeed] = useState(6);
  const [drills, setDrills] = useState<DrillChoice>("both");
  const [seconds, setSeconds] = useState("30");
  const [padWidth, setPadWidth] = useState("");
  const [rounds, setRounds] = useState("7");
  const [errors, setErrors] = useState<string[]>([]);
  /** 직전 드릴의 프레임 측정 (SPEC 5.6) */
  const [lastFrames, setLastFrames] = useState<DrillOutcome["frames"]>(null);

  function start() {
    setErrors([]);
    try {
      a.start({
        gameId,
        actualDpi: Number(actualDpi),
        step: step === "" ? undefined : Number(step),
        pointerSpeed,
        drills,
        durationMs: Number(seconds) * 1000,
        padWidthCm: padWidth === "" ? undefined : Number(padWidth),
        rounds: Number(rounds),
      });
    } catch (e) {
      if (e instanceof ValidationError) setErrors(e.errors.map((x) => `${x.field}: ${x.message}`));
      else throw e;
    }
  }

  const btn = "rounded px-4 py-2 font-semibold disabled:opacity-40";

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">AOS 자동 진행 (useAosSession)</h2>
      <p className="text-sm text-zinc-500">
        처음 설정만 넣으면 라운드마다 low/high DPI로 드릴이 자동으로 이어집니다. 마우스 DPI는 바꾸지 마세요.
        &quot;포인터 정확도 향상&quot;은 꺼 두세요. 진행 중 새로고침하면 그 라운드를 처음부터 합니다.
      </p>

      {(a.status === "idle" || a.status === "loading") && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm">
              <span className="block text-zinc-400">게임</span>
              <select value={gameId} onChange={(e) => setGameId(e.target.value as AosGameId)} className="rounded bg-zinc-800 px-2 py-1">
                {AOS_GAMES.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </label>
            <NumField label="지금 마우스 DPI" value={actualDpi} onChange={setActualDpi} />
            <NumField
              label="DPI 조절 단위"
              value={step}
              onChange={setStep}
              placeholder={Number(actualDpi) > 0 ? `자동 ${defaultDpiStep(Number(actualDpi))}` : ""}
            />
            <PointerSpeedField value={pointerSpeed} onChange={setPointerSpeed} />
            <label className="text-sm">
              <span className="block text-zinc-400">드릴</span>
              <select value={drills} onChange={(e) => setDrills(e.target.value as DrillChoice)} className="rounded bg-zinc-800 px-2 py-1">
                <option value="both">둘 다</option>
                <option value="aim">에임만</option>
                <option value="kiting">카이팅만</option>
              </select>
            </label>
            <NumField label="제한 시간(초)" value={seconds} onChange={setSeconds} />
            <NumField label="패드 폭(cm, 선택)" value={padWidth} onChange={setPadWidth} />
            <NumField label="라운드" value={rounds} onChange={setRounds} />
          </div>
          <button onClick={start} disabled={a.status === "loading"} className={`${btn} bg-sky-600 hover:bg-sky-500`}>
            설정 완료
          </button>
          {errors.length > 0 && <ul className="text-sm text-red-400">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        </div>
      )}

      {a.setup && a.pair && (
        <>
          <p className="text-sm">
            라운드 {Math.min(a.round + 1, a.rounds)} / {a.rounds} · low <b>{a.pair.low}</b> · high <b>{a.pair.high}</b> DPI ·
            추정치 {a.estimate} · 화면 {a.setup.screenWidthPx}px
            {a.setup.padWidthCm !== undefined && ` · 패드 ${a.setup.padWidthCm}cm`}
          </p>
          <DrillCanvas
            kind={a.task?.drill ?? "aim"}
            actualDpi={a.setup.actualDpi}
            candidateDpi={a.task?.candidateDpi ?? a.setup.actualDpi}
            osMultiplier={a.task?.osMultiplier ?? 1}
            durationMs={a.setup.durationMs}
            seed={a.task?.seed ?? 0}
            label={a.task ? `라운드 ${a.round + 1} · ${a.task.candidate} ${a.task.candidateDpi} DPI · ${DRILL_NAME[a.task.drill]}` : undefined}
            onDone={(o) => {
              setLastFrames(o.frames);
              a.submit(o.kind === "aim" ? { kind: "aim", aim: o.aim! } : { kind: "kiting", kiting: o.kiting! });
            }}
            overlay={({ start: startDrill, paused, exitFullscreen }) => (
              <div className="space-y-4 text-center">
                {paused && (
                  <button onClick={startDrill} className={`${btn} bg-sky-600`}>이어 하기</button>
                )}

                {!paused && a.task && (
                  <>
                    <p className="text-zinc-400">
                      과제 {a.task.index + 1} / {a.task.total}
                    </p>
                    <p className="text-2xl font-bold">
                      {DRILL_NAME[a.task.drill]} · {a.task.candidate} {a.task.candidateDpi} DPI
                    </p>
                    <button onClick={startDrill} className={`${btn} bg-sky-600 px-8 py-3 text-lg hover:bg-sky-500`}>
                      시작 (전체 화면)
                    </button>
                  </>
                )}

                {!paused && a.roundComplete && a.scores && (
                  <>
                    <p className="text-xl font-bold">라운드 {a.round + 1} 결과</p>
                    <table className="mx-auto text-left text-sm">
                      <tbody>
                        {(["low", "high"] as const).map((c) => (
                          <tr key={c} className={a.recommendation === c ? "text-green-400" : ""}>
                            <td className="pr-4 font-semibold">{c} {a.pair![c]} DPI</td>
                            <td className="pr-4">점수 {a.scores![c].toFixed(1)}</td>
                            <td className="text-zinc-400">
                              <OutcomeDetail o={(c === "low" ? a.lowResult : a.highResult) ?? {}} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p>{a.recommendation ? `추천: ${a.recommendation}` : "점수가 같습니다. 느낌으로 고르세요."}</p>
                    <div className="flex justify-center gap-3">
                      <button onClick={() => a.choose("low")} className={`${btn} bg-zinc-700 hover:bg-zinc-600`}>low가 낫다</button>
                      <button onClick={() => a.choose("high")} className={`${btn} bg-zinc-700 hover:bg-zinc-600`}>high가 낫다</button>
                      <button onClick={a.retryRound} className={`${btn} bg-zinc-800`}>이 라운드 다시</button>
                    </div>
                  </>
                )}

                {a.result && (
                  <>
                    <p className="text-xl font-bold text-green-400">완료</p>
                    <p className="text-3xl font-bold">{a.result.dpi} DPI</p>
                    <p>
                      지금 {a.setup!.actualDpi} → {a.result.dpi} ({a.result.change >= 0 ? "+" : ""}{a.result.change}) ·
                      화면 끝까지 {a.result.cmPerScreenWidth.toFixed(2)} cm
                    </p>
                    <p className="text-sm text-zinc-400">마우스 소프트웨어에서 DPI를 {a.result.dpi}로 바꾸세요.</p>
                  </>
                )}

                {lastFrames && (
                  <p className="text-xs">
                    직전 드릴 프레임: <FrameSummary f={lastFrames} />
                  </p>
                )}

                <div className="flex justify-center gap-3 text-sm">
                  {a.canUndo && <button onClick={a.undo} className="rounded bg-zinc-800 px-3 py-1">이전 라운드로</button>}
                  <button onClick={exitFullscreen} className="rounded bg-zinc-800 px-3 py-1">전체 화면 끄기</button>
                  <button
                    onClick={() => {
                      exitFullscreen();
                      a.reset();
                    }}
                    className="rounded bg-red-900 px-3 py-1"
                  >
                    처음부터
                  </button>
                </div>
              </div>
            )}
          />
        </>
      )}
    </section>
  );
}

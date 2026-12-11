"use client";

import { useState } from "react";
import { usePsaSession } from "@/hooks/usePsaSession";
import { ValidationError } from "@/core/validate";
import { NumField } from "./fields";

export function PsaPanel() {
  const s = usePsaSession();
  const [base, setBase] = useState("820");
  const [step, setStep] = useState("10");
  const [spread, setSpread] = useState("0.5");
  const [rounds, setRounds] = useState("7");
  const [errors, setErrors] = useState<string[]>([]);

  function start() {
    setErrors([]);
    try {
      s.start(
        { genre: "fps", gameId: "cs2", dpi: 800 },
        { base: Number(base), step: Number(step), spread: Number(spread), rounds: Number(rounds) },
      );
    } catch (e) {
      if (e instanceof ValidationError) setErrors(e.errors.map((x) => `${x.field}: ${x.message}`));
      else throw e;
    }
  }

  const btn = "rounded px-3 py-1 text-sm disabled:opacity-40";

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">PSA 훅 (usePsaSession)</h2>
      <p className="text-sm text-zinc-500">
        상태: <b>{s.status}</b> — 진행 중에 새로고침해도 이어지는지 확인하세요.
      </p>
      {(s.status === "idle" || s.status === "loading") && (
        <div className="flex flex-wrap items-end gap-3">
          <NumField label="base" value={base} onChange={setBase} />
          <NumField label="step" value={step} onChange={setStep} />
          <NumField label="spread" value={spread} onChange={setSpread} />
          <NumField label="rounds" value={rounds} onChange={setRounds} />
          <button onClick={start} disabled={s.status === "loading"} className={`${btn} bg-sky-600 hover:bg-sky-500`}>
            시작
          </button>
        </div>
      )}
      {errors.length > 0 && <ul className="text-sm text-red-400">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      {s.pair && (
        <div className="space-y-2">
          <p>
            라운드 {s.round} / {s.rounds} · low <b className="text-2xl">{s.pair.low}</b> · high{" "}
            <b className="text-2xl">{s.pair.high}</b> · 추정치 <b>{s.estimate}</b>
          </p>
          <div className="flex gap-2">
            <button onClick={() => s.choose("low")} disabled={s.status !== "running"} className={`${btn} bg-zinc-700`}>low가 낫다</button>
            <button onClick={() => s.choose("high")} disabled={s.status !== "running"} className={`${btn} bg-zinc-700`}>high가 낫다</button>
            <button onClick={s.undo} disabled={!s.canUndo} className={`${btn} bg-zinc-700`}>되돌리기</button>
            <button onClick={s.reset} className={`${btn} bg-red-800`}>초기화</button>
          </div>
          {s.status === "done" && <p className="text-green-400">완료 — 결과 {s.estimate}</p>}
          <ol className="text-sm text-zinc-400">
            {s.history.map((h, i) => (
              <li key={i}>{i + 1}. {h.low.toFixed(3)} / {h.high.toFixed(3)} → {h.pick}</li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

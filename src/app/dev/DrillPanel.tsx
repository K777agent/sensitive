"use client";

import { useState } from "react";
import { DrillCanvas, type DrillOutcome } from "./DrillCanvas";
import type { DrillKind } from "@/core/drill/score";
import { NumField } from "./fields";

export function DrillPanel() {
  const [kind, setKind] = useState<DrillKind>("aim");
  const [actualDpi, setActualDpi] = useState("800");
  const [candidateDpi, setCandidateDpi] = useState("800");
  const [seconds, setSeconds] = useState("30");
  const [seed, setSeed] = useState("1");
  const [outcomes, setOutcomes] = useState<DrillOutcome[]>([]);

  const valid = [actualDpi, candidateDpi, seconds].every((v) => Number(v) > 0) && Number.isInteger(Number(seed));

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">드릴</h2>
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
        <NumField label="제한 시간(초)" value={seconds} onChange={setSeconds} />
        <NumField label="시드" value={seed} onChange={setSeed} />
        <button
          onClick={() => setSeed(String(Math.floor(Math.random() * 1e9)))}
          className="rounded bg-zinc-700 px-3 py-1 text-sm hover:bg-zinc-600"
        >
          시드 무작위
        </button>
      </div>
      <p className="text-sm text-zinc-500">
        같은 시드면 같은 과제가 나옵니다. 후보 DPI만 바꿔 두 번 해 보고 점수를 비교하세요.
      </p>
      {valid ? (
        <DrillCanvas
          kind={kind}
          actualDpi={Number(actualDpi)}
          candidateDpi={Number(candidateDpi)}
          durationMs={Number(seconds) * 1000}
          seed={Number(seed)}
          onDone={(o) => setOutcomes((prev) => [o, ...prev])}
        />
      ) : (
        <p className="text-sm text-red-400">DPI·시간은 0보다 크고, 시드는 정수여야 합니다.</p>
      )}
      {outcomes.length > 0 && (
        <table className="w-full text-left text-sm">
          <thead className="text-zinc-400">
            <tr><th>종류</th><th>후보 DPI</th><th>모드</th><th>시드</th><th>점수</th><th>상세</th></tr>
          </thead>
          <tbody>
            {outcomes.map((o, i) => (
              <tr key={i} className="border-t border-zinc-800">
                <td>{o.kind}</td>
                <td>{o.candidateDpi}</td>
                <td>{o.mode}</td>
                <td>{o.seed}</td>
                <td className="font-semibold">{o.score.toFixed(1)}</td>
                <td className="text-zinc-400">
                  {o.aim &&
                    `적중 ${o.aim.hits} · 빗나감 ${o.aim.misses} · 놓침 ${o.aim.expired} · 적중률 ${(o.aim.accuracy * 100).toFixed(0)}% · 반응 ${o.aim.avgReactionSec.toFixed(3)}s`}
                  {o.kiting &&
                    `적중 ${o.kiting.hits} · 처치 ${o.kiting.kills} · 피해 ${o.kiting.damageTaken} · 잘못 클릭 ${o.kiting.misclicks}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

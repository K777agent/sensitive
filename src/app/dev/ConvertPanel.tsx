"use client";

import { useState } from "react";
import { FPS_GAMES, getFpsGame } from "@/core/games";
import { cmPer360, convertSens, validateFpsSetting } from "@/core/fps";
import { NumField } from "./fields";

export function ConvertPanel() {
  const [gameId, setGameId] = useState("cs2");
  const [sens, setSens] = useState("2");
  const [dpi, setDpi] = useState("800");
  const [multiplier, setMultiplier] = useState("0.02");

  const game = getFpsGame(gameId);
  const from = {
    gameId,
    sens: Number(sens),
    dpi: Number(dpi),
    multiplier: game?.multiplier ? Number(multiplier) : undefined,
  };
  const errors = validateFpsSetting(from);

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">FPS 변환</h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="block text-zinc-400">게임</span>
          <select value={gameId} onChange={(e) => setGameId(e.target.value)} className="rounded bg-zinc-800 px-2 py-1">
            {FPS_GAMES.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
        <NumField label="감도" value={sens} onChange={setSens} />
        <NumField label="DPI" value={dpi} onChange={setDpi} />
        {game?.multiplier && <NumField label={game.multiplier.name} value={multiplier} onChange={setMultiplier} />}
      </div>
      {errors.length > 0 ? (
        <ul className="text-sm text-red-400">{errors.map((e) => <li key={e.field}>{e.field}: {e.message}</li>)}</ul>
      ) : (
        <>
          <p>cm/360: <b>{cmPer360(from).toFixed(2)}</b></p>
          <table className="text-left text-sm">
            <thead className="text-zinc-400"><tr><th className="pr-6">게임</th><th>같은 cm/360 감도 (같은 DPI)</th></tr></thead>
            <tbody>
              {FPS_GAMES.map((g) => (
                <tr key={g.id} className="border-t border-zinc-800">
                  <td className="pr-6">{g.name}</td>
                  <td>{convertSens(from, { gameId: g.id }).toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}

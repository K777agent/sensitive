// 임시 시험 페이지 (SPEC 7.3). UI 완성 후, 배포 전에 src/app/dev/ 폴더째 삭제한다.

import type { Metadata } from "next";
import { AosPanel } from "./AosPanel";
import { DrillPanel } from "./DrillPanel";
import { PsaPanel } from "./PsaPanel";
import { ConvertPanel } from "./ConvertPanel";

export const metadata: Metadata = {
  title: "dev — 로직 시험",
  robots: { index: false, follow: false },
};

export default function DevPage() {
  return (
    <main className="mx-auto max-w-5xl space-y-10 bg-zinc-900 p-6 text-zinc-100">
      <header>
        <h1 className="text-2xl font-bold">로직 시험 페이지 (임시)</h1>
        <p className="text-sm text-zinc-400">꾸밈 없는 확인용 화면입니다. 배포 전에 삭제합니다.</p>
      </header>
      <AosPanel />
      <DrillPanel />
      <PsaPanel />
      <ConvertPanel />
    </main>
  );
}

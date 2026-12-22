import { Flag } from "lucide-react";
import { Container } from "@/components/ui/primitives";
import { F1SubNav } from "@/components/f1/F1SubNav";

export const dynamic = "force-dynamic";

export default function F1Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="relative overflow-hidden border-b border-ink-700 bg-ink-900">
        <div className="absolute inset-y-0 right-0 w-2/3 bg-gradient-to-l from-f1/15 to-transparent" aria-hidden />
        <div
          className="absolute -right-10 top-0 h-full w-72 opacity-[0.07]"
          style={{ background: "repeating-linear-gradient(135deg, #fff 0 14px, transparent 14px 28px)" }}
          aria-hidden
        />
        <Container className="relative">
          <div className="flex items-center gap-3 pt-6">
            <span className="grid size-9 place-items-center rounded-lg bg-f1 text-white shadow-lg shadow-f1/30">
              <Flag className="size-5" />
            </span>
            <div>
              <p className="font-display text-2xl font-black tracking-tight">Formula 1</p>
              <p className="text-xs text-mute">FIA Formula One World Championship</p>
            </div>
          </div>
          <div className="mt-3">
            <F1SubNav />
          </div>
        </Container>
      </div>
      <Container className="py-8 sm:py-10">{children}</Container>
    </>
  );
}

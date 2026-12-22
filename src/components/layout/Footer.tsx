import Link from "next/link";
import { SPORTS } from "@/sports/registry";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-ink-700 bg-ink-900">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-3 max-w-md text-sm text-mute">
            Every sport, every statistic, one place. All statistics come from the data providers credited on each
            page. SportsCentral never shows estimated, simulated or sample figures as real data.
          </p>
        </div>
        <div>
          <p className="eyebrow mb-3">Sports</p>
          <ul className="space-y-2 text-sm">
            {SPORTS.map((s) => (
              <li key={s.slug}>
                <Link href={s.href} className="text-mute transition hover:text-white">
                  {s.name}
                  {s.status !== "live" && <span className="ml-1.5 text-xs text-dim">(soon)</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-3">Data sources</p>
          <ul className="space-y-2 text-sm text-mute">
            <li><a className="hover:text-white" href="https://github.com/jolpica/jolpica-f1" target="_blank" rel="noreferrer">Jolpica-F1 API</a></li>
            <li><a className="hover:text-white" href="https://openf1.org" target="_blank" rel="noreferrer">OpenF1 API</a></li>
            <li><a className="hover:text-white" href="https://www.bbc.co.uk/sport" target="_blank" rel="noreferrer">BBC Sport RSS</a></li>
            <li><a className="hover:text-white" href="https://www.motorsport.com" target="_blank" rel="noreferrer">Motorsport.com RSS</a></li>
            <li><Link className="hover:text-white" href="/about/data">How we source data</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-ink-700 py-5 text-center text-xs text-dim">
        SportsCentral is an independent project and is not affiliated with Formula 1, the FIA or any league.
        F1 and related marks are trademarks of Formula One Licensing B.V.
      </div>
    </footer>
  );
}

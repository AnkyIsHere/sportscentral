import type { CircuitInfo } from "@/sports/f1/openf1/multiviewer";

/**
 * Renders the circuit outline from MultiViewer positional data as an SVG,
 * rotated to the broadcast orientation, with numbered corners.
 */
export function TrackMap({ info, colour = "#E10600", label }: { info: CircuitInfo; colour?: string; label: string }) {
  const rad = ((info.rotation ?? 0) * Math.PI) / 180;
  const rotate = (x: number, y: number) => ({
    x: x * Math.cos(rad) - y * Math.sin(rad),
    y: x * Math.sin(rad) + y * Math.cos(rad),
  });

  const points = info.x.map((x, i) => rotate(x, info.y[i]));
  const corners = info.corners.map((c) => ({ ...c, p: rotate(c.trackPosition.x, c.trackPosition.y) }));
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const pad = Math.max(maxX - minX, maxY - minY) * 0.08;
  const vb = `${minX - pad} ${-(maxY + pad)} ${maxX - minX + pad * 2} ${maxY - minY + pad * 2}`;
  const stroke = Math.max(maxX - minX, maxY - minY) / 90;
  // SVG y axis points down; positional data y points up.
  const d = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(0)},${(-p.y).toFixed(0)}`).join(" ") + " Z";

  return (
    <svg viewBox={vb} role="img" aria-label={`Track map of ${label}`} className="h-full w-full">
      <path d={d} fill="none" stroke="#ffffff14" strokeWidth={stroke * 3.2} strokeLinejoin="round" strokeLinecap="round" />
      <path d={d} fill="none" stroke={colour} strokeWidth={stroke} strokeLinejoin="round" strokeLinecap="round" />
      {points[0] && <circle cx={points[0].x} cy={-points[0].y} r={stroke * 1.6} fill="#fff" />}
      {corners.map((c) => (
        <g key={`${c.number}${c.letter ?? ""}`}>
          <circle cx={c.p.x} cy={-c.p.y} r={stroke * 2.4} fill="#16161a" stroke="#ffffff40" strokeWidth={stroke * 0.25} />
          <text
            x={c.p.x}
            y={-c.p.y}
            fill="#fff"
            fontSize={stroke * 2.6}
            fontWeight={700}
            textAnchor="middle"
            dominantBaseline="central"
          >
            {c.number}{c.letter ?? ""}
          </text>
        </g>
      ))}
    </svg>
  );
}

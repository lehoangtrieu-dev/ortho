import { useId, useRef } from "react";
import { Maximize2, X } from "lucide-react";
import type {
  WritingMapZoneTone,
  WritingSingleVisual,
  WritingTask1Visual,
} from "../types";
import { WritingDiagram } from "./WritingDiagram";

interface Props {
  visual: WritingTask1Visual;
}

const SERIES_COLORS = [
  "#172554", // blue-950
  "#2563eb", // blue-600
  "#0d9488", // teal-600
  "#d97706", // amber-600
  "#7c3aed", // violet-600
  "#e11d48", // rose-600
  "#475569", // slate-600
];

const MAP_ZONE_STYLES: Record<
  WritingMapZoneTone,
  { fill: string; stroke: string; text: string; dash?: string }
> = {
  building: {
    fill: "rgba(23, 37, 84, 0.08)",
    stroke: "rgba(23, 37, 84, 0.45)",
    text: "#172554",
  },
  green: {
    fill: "#ecfdf5",
    stroke: "rgba(5, 150, 105, 0.45)",
    text: "#065f46",
  },
  water: {
    fill: "#f0f9ff",
    stroke: "rgba(2, 132, 199, 0.45)",
    text: "#075985",
  },
  road: {
    fill: "rgba(100, 116, 139, 0.14)",
    stroke: "rgba(100, 116, 139, 0.35)",
    text: "#334155",
  },
  accent: {
    fill: "#fff7ed",
    stroke: "rgba(234, 88, 12, 0.5)",
    text: "#9a3412",
  },
  plain: {
    fill: "#ffffff",
    stroke: "rgba(23, 37, 84, 0.25)",
    text: "#334155",
    dash: "3 2",
  },
};

function computeNiceScale(
  maxVal: number,
  ticks = 4,
): {
  max: number;
  step: number;
  values: number[];
} {
  if (maxVal <= 0) {
    return { max: 100, step: 25, values: [0, 25, 50, 75, 100] };
  }
  const rawStep = maxVal / ticks;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  const niceNormalized =
    normalized <= 1
      ? 1
      : normalized <= 2
        ? 2
        : normalized <= 2.5
          ? 2.5
          : normalized <= 5
            ? 5
            : 10;

  const step = niceNormalized * magnitude;
  const max = Math.ceil(maxVal / step) * step;
  const values: number[] = [];
  for (let v = 0; v <= max + step * 0.001; v += step) {
    values.push(Math.round(v * 100) / 100);
  }
  return { max, step, values };
}

function renderPointMarker(
  shapeIndex: number,
  cx: number,
  cy: number,
  color: string,
) {
  switch (shapeIndex % 4) {
    case 0:
      return (
        <circle
          cx={cx}
          cy={cy}
          r={3.5}
          fill="#ffffff"
          stroke={color}
          strokeWidth={2}
        />
      );
    case 1:
      return (
        <rect
          x={cx - 3.2}
          y={cy - 3.2}
          width={6.4}
          height={6.4}
          fill="#ffffff"
          stroke={color}
          strokeWidth={2}
        />
      );
    case 2:
      return (
        <polygon
          points={`${cx},${cy - 4.2} ${cx + 4.2},${cy} ${cx},${cy + 4.2} ${cx - 4.2},${cy}`}
          fill="#ffffff"
          stroke={color}
          strokeWidth={2}
        />
      );
    default:
      return (
        <polygon
          points={`${cx},${cy - 4} ${cx + 4},${cy + 3.2} ${cx - 4},${cy + 3.2}`}
          fill="#ffffff"
          stroke={color}
          strokeWidth={2}
        />
      );
  }
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describePieSlice(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
): string {
  const clamped = Math.min(endAngle - startAngle, 359.99);
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, startAngle + clamped);
  const largeArc = clamped > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
}

const LineVisual = ({
  visual,
}: {
  visual: Extract<WritingSingleVisual, { kind: "line" }>;
}) => {
  const width = 520;
  const height = 265;
  const pad = { top: 18, right: 20, bottom: 34, left: 50 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allValues = visual.series.flatMap((s) => s.values);
  const scale = computeNiceScale(Math.max(...allValues, 1), 4);
  const xCount = Math.max(visual.xLabels.length, 2);

  const getX = (idx: number) => pad.left + (idx / (xCount - 1)) * plotW;
  const getY = (val: number) => pad.top + plotH - (val / scale.max) * plotH;

  return (
    <div className="space-y-2.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={visual.title}
        className="w-full h-auto block select-none"
      >
        {scale.values.map((tick) => {
          const y = getY(tick);
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                stroke={
                  tick === 0 ? "rgba(23,37,84,0.28)" : "rgba(23,37,84,0.1)"
                }
                strokeDasharray={tick === 0 ? undefined : "3 3"}
              />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                fontSize="9.5"
                fill="rgba(23,37,84,0.55)"
              >
                {tick}
                {visual.unit}
              </text>
            </g>
          );
        })}

        {visual.xLabels.map((label, idx) => (
          <text
            key={`${label}-${idx}`}
            x={getX(idx)}
            y={height - 10}
            textAnchor="middle"
            fontSize="9.5"
            fill="rgba(23,37,84,0.65)"
          >
            {label}
          </text>
        ))}

        {visual.series.map((s, sIdx) => {
          const color = SERIES_COLORS[sIdx % SERIES_COLORS.length];
          const d = s.values
            .map((v, i) => `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(v)}`)
            .join(" ");

          return (
            <g key={s.name}>
              <path
                d={d}
                fill="none"
                stroke={color}
                strokeWidth={2.2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {s.values.map((v, i) => (
                <g key={i}>
                  <title>{`${s.name} (${visual.xLabels[i]}): ${v}${visual.unit}`}</title>
                  {renderPointMarker(sIdx, getX(i), getY(v), color)}
                </g>
              ))}
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 border-t border-blue-950/10">
        {visual.series.map((s, sIdx) => {
          const color = SERIES_COLORS[sIdx % SERIES_COLORS.length];
          return (
            <div
              key={s.name}
              className="inline-flex items-center gap-1.5 text-[11px] text-blue-950/75"
            >
              <span
                className="inline-block w-3 h-0.5 rounded-full"
                style={{ backgroundColor: color }}
              />
              <span>{s.name}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const BarVisual = ({
  visual,
}: {
  visual: Extract<WritingSingleVisual, { kind: "bar" }>;
}) => {
  const width = 520;
  const height = 270;
  const pad = { top: 20, right: 16, bottom: 42, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allValues = visual.series.flatMap((s) => s.values);
  const scale = computeNiceScale(Math.max(...allValues, 1), 4);
  const catCount = Math.max(visual.categories.length, 1);
  const seriesCount = Math.max(visual.series.length, 1);

  const groupWidth = plotW / catCount;
  const innerGroupW = groupWidth * 0.74;
  const barGap = seriesCount > 1 ? 2.5 : 0;
  const barW = Math.max(
    6,
    (innerGroupW - barGap * (seriesCount - 1)) / seriesCount,
  );
  const showValueLabels = catCount * seriesCount <= 16;
  const catFontSize = catCount > 5 ? 8.5 : 9.5;

  const getY = (val: number) => pad.top + plotH - (val / scale.max) * plotH;

  return (
    <div className="space-y-2.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={visual.title}
        className="w-full h-auto block select-none"
      >
        {scale.values.map((tick) => {
          const y = getY(tick);
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                stroke={
                  tick === 0 ? "rgba(23,37,84,0.28)" : "rgba(23,37,84,0.1)"
                }
                strokeDasharray={tick === 0 ? undefined : "3 3"}
              />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                fontSize="9.5"
                fill="rgba(23,37,84,0.55)"
              >
                {tick}
                {visual.unit}
              </text>
            </g>
          );
        })}

        {visual.categories.map((cat, cIdx) => {
          const groupStartX =
            pad.left + cIdx * groupWidth + (groupWidth - innerGroupW) / 2;
          const groupCenterX = pad.left + cIdx * groupWidth + groupWidth / 2;

          return (
            <g key={`${cat}-${cIdx}`}>
              {visual.series.map((s, sIdx) => {
                const val = s.values[cIdx] ?? 0;
                const y = getY(val);
                const barH = Math.max(1, pad.top + plotH - y);
                const x = groupStartX + sIdx * (barW + barGap);
                const color = SERIES_COLORS[sIdx % SERIES_COLORS.length];

                return (
                  <g key={s.name}>
                    <title>{`${s.name} — ${cat}: ${val}${visual.unit}`}</title>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={2}
                      fill={color}
                      opacity={0.9}
                    />
                    {showValueLabels && (
                      <text
                        x={x + barW / 2}
                        y={y - 4}
                        textAnchor="middle"
                        fontSize="8"
                        fill="rgba(23,37,84,0.65)"
                      >
                        {val}
                      </text>
                    )}
                  </g>
                );
              })}

              <text
                x={groupCenterX}
                y={height - 14}
                textAnchor="middle"
                fontSize={catFontSize}
                fill="rgba(23,37,84,0.72)"
              >
                {cat}
              </text>
            </g>
          );
        })}
      </svg>

      {visual.series.length > 1 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 border-t border-blue-950/10">
          {visual.series.map((s, sIdx) => {
            const color = SERIES_COLORS[sIdx % SERIES_COLORS.length];
            return (
              <div
                key={s.name}
                className="inline-flex items-center gap-1.5 text-[11px] text-blue-950/75"
              >
                <span
                  className="inline-block size-2.5 rounded-xs"
                  style={{ backgroundColor: color }}
                />
                <span>{s.name}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const PieVisual = ({
  visual,
}: {
  visual: Extract<WritingSingleVisual, { kind: "pie" }>;
}) => {
  const unit = visual.unit ?? "%";
  const legendNames = Array.from(
    new Set(visual.charts.flatMap((c) => c.slices.map((s) => s.name))),
  );
  const colorOf = (name: string) => {
    const idx = legendNames.indexOf(name);
    return SERIES_COLORS[(idx >= 0 ? idx : 0) % SERIES_COLORS.length];
  };

  return (
    <div className="space-y-3">
      <div
        className={`grid gap-4 ${
          visual.charts.length === 1
            ? "grid-cols-1 max-w-60 mx-auto"
            : visual.charts.length === 2
              ? "grid-cols-1 sm:grid-cols-2"
              : "grid-cols-1 sm:grid-cols-3"
        }`}
      >
        {visual.charts.map((chart) => {
          const total = chart.slices.reduce((sum, s) => sum + s.value, 0) || 1;
          const slicesWithAngles = chart.slices.reduce<
            {
              name: string;
              value: number;
              start: number;
              end: number;
              pct: number;
            }[]
          >((acc, slice) => {
            const prevEnd = acc.length > 0 ? acc[acc.length - 1].end : 0;
            const angle = (slice.value / total) * 360;
            acc.push({
              name: slice.name,
              value: slice.value,
              start: prevEnd,
              end: prevEnd + angle,
              pct: Math.round((slice.value / total) * 100),
            });
            return acc;
          }, []);

          return (
            <div
              key={chart.label}
              className="flex flex-col items-center gap-1.5"
            >
              <span className="text-[11px] font-bold uppercase tracking-widest text-blue-950/65">
                {chart.label}
              </span>
              <svg
                viewBox="0 0 180 180"
                role="img"
                aria-label={`${visual.title} — ${chart.label}`}
                className="w-40 h-40 sm:w-44 sm:h-44 block select-none"
              >
                {slicesWithAngles.map((s) => {
                  const midAngle = (s.start + s.end) / 2;
                  const labelPos = polarToCartesian(90, 90, 52, midAngle);
                  const color = colorOf(s.name);
                  return (
                    <g key={s.name}>
                      <title>{`${s.name}: ${s.value}${unit}`}</title>
                      <path
                        d={describePieSlice(90, 90, 78, s.start, s.end)}
                        fill={color}
                        stroke="#ffffff"
                        strokeWidth={1.8}
                      />
                      {s.pct >= 7 && (
                        <text
                          x={labelPos.x}
                          y={labelPos.y + 3.5}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="700"
                          fill="#ffffff"
                        >
                          {s.value}
                          {unit}
                        </text>
                      )}
                    </g>
                  );
                })}
                <circle cx={90} cy={90} r={24} fill="#ffffff" />
              </svg>
            </div>
          );
        })}
      </div>

      {/* Shared Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-blue-950/10">
        {legendNames.map((name) => (
          <div
            key={name}
            className="inline-flex items-center gap-1.5 text-[11px] text-blue-950/75"
          >
            <span
              className="inline-block size-2.5 rounded-xs shrink-0"
              style={{ backgroundColor: colorOf(name) }}
            />
            <span>{name}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const TableVisual = ({
  visual,
}: {
  visual: Extract<WritingSingleVisual, { kind: "table" }>;
}) => {
  const captionId = useId();

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className="writing-table-wrapper rounded-sm border border-blue-950/15 bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
    >
      <table className="w-full text-left text-xs tabular-nums">
        <caption id={captionId} className="sr-only">
          {visual.title}
        </caption>
        <thead>
          <tr className="bg-blue-950/4 border-b border-blue-950/15">
            {visual.headers.map((header, idx) => (
              <th
                key={`${header}-${idx}`}
                scope="col"
                className={`px-3 py-2 text-[10px] uppercase tracking-wider font-bold text-blue-950/75 whitespace-nowrap border-b border-blue-950/15 bg-slate-50 ${
                  idx === 0 ? "text-left" : "text-right"
                }`}
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-blue-950/10">
          {visual.rows.map((row, rIdx) => (
            <tr key={rIdx} className="hover:bg-blue-950/2 transition-colors">
              {row.map((cell, cIdx) =>
                cIdx === 0 ? (
                  <th
                    key={cIdx}
                    scope="row"
                    className="px-3 py-2 font-semibold text-blue-950 whitespace-nowrap bg-white"
                  >
                    {cell}
                  </th>
                ) : (
                  <td
                    key={cIdx}
                    className="px-3 py-2 text-right text-blue-950/80 whitespace-nowrap"
                  >
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

function wrapSvgText(text: string, maxChars: number, maxLines = 3): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

const ProcessVisual = ({
  visual,
}: {
  visual: Extract<WritingSingleVisual, { kind: "process" }>;
}) => {
  const markerId = useId();
  const arrowId = `${markerId}-proc-arrow`;
  const loopArrowId = `${markerId}-loop-arrow`;

  const steps = visual.steps;
  const cols = steps.length > 6 ? 4 : 3;
  const rows = Math.ceil(steps.length / cols);

  const width = 520;
  const padX = 12;
  const padTop = 14;
  const gapX = cols === 4 ? 18 : 26;
  const hasLoop =
    typeof visual.loopTo === "number" &&
    visual.loopTo >= 0 &&
    visual.loopTo < steps.length;
  const gapY = hasLoop ? 40 : 30;
  const nodeW = (width - padX * 2 - gapX * (cols - 1)) / cols;
  const nodeH = cols === 4 ? 84 : 88;
  const height = padTop + rows * nodeH + (rows - 1) * gapY + 14;

  // Serpentine layout: even rows go left -> right, odd rows go right -> left
  const positioned = steps.map((step, idx) => {
    const row = Math.floor(idx / cols);
    const colInRow = idx % cols;
    const col = row % 2 === 0 ? colInRow : cols - 1 - colInRow;
    const x = padX + col * (nodeW + gapX);
    const y = padTop + row * (nodeH + gapY);
    return { step, idx, row, col, x, y };
  });

  const maxDetailChars = cols === 4 ? 17 : 22;
  const maxTitleChars = cols === 4 ? 15 : 20;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={visual.title}
      className="w-full h-auto block select-none rounded-xs border border-blue-950/10 bg-white"
    >
      <defs>
        <marker
          id={arrowId}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#172554" />
        </marker>
        <marker
          id={loopArrowId}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#0d9488" />
        </marker>
      </defs>

      {/* Connector arrows between sequential steps */}
      {positioned.slice(0, -1).map((curr, i) => {
        const next = positioned[i + 1];
        if (curr.row === next.row) {
          const goingRight = next.col > curr.col;
          const x1 = goingRight ? curr.x + nodeW : curr.x;
          const x2 = goingRight ? next.x - 2 : next.x + nodeW + 2;
          const y = curr.y + nodeH / 2;
          return (
            <line
              key={`arrow-${i}`}
              x1={x1}
              y1={y}
              x2={x2}
              y2={y}
              stroke="#172554"
              strokeWidth="1.5"
              markerEnd={`url(#${arrowId})`}
            />
          );
        }
        // Row drop connector
        const x = curr.x + nodeW / 2;
        const y1 = curr.y + nodeH;
        const y2 = next.y - 2;
        return (
          <line
            key={`arrow-${i}`}
            x1={x}
            y1={y1}
            x2={x}
            y2={y2}
            stroke="#172554"
            strokeWidth="1.5"
            markerEnd={`url(#${arrowId})`}
          />
        );
      })}

      {/* Optional Cycle Return Loop Arrow routed cleanly through the middle corridor */}
      {hasLoop &&
        (() => {
          const last = positioned[positioned.length - 1];
          const target = positioned[visual.loopTo!];
          const startX = last.x + nodeW / 2;
          const startY = last.y;
          const midY = padTop + nodeH + gapY / 2;
          const targetX = target.x + nodeW / 2;
          const targetY = target.y + nodeH + 2;
          const pathD = `M ${startX} ${startY} L ${startX} ${midY} L ${targetX} ${midY} L ${targetX} ${targetY}`;
          return (
            <g>
              <path
                d={pathD}
                fill="none"
                stroke="#0d9488"
                strokeWidth="1.6"
                strokeDasharray="4 3"
                markerEnd={`url(#${loopArrowId})`}
              />
              {visual.loopLabel && (
                <text
                  x={(startX + targetX) / 2}
                  y={midY - 5}
                  textAnchor="middle"
                  fontSize="8"
                  fontWeight="700"
                  fill="#0d9488"
                >
                  {visual.loopLabel}
                </text>
              )}
            </g>
          );
        })()}

      {/* Step Nodes */}
      {positioned.map(({ step, idx, x, y }) => {
        const cleanTitle = step.title.replace(/^\d+\.\s*/, "");
        const titleLines = wrapSvgText(cleanTitle, maxTitleChars, 2);
        const detailLines = wrapSvgText(step.detail, maxDetailChars, 2);
        const cx = x + nodeW / 2;
        const titleStartY = y + 26;
        const detailStartY = titleStartY + titleLines.length * 10 + 4;

        return (
          <g key={step.title}>
            <title>{`${step.title}: ${step.detail}`}</title>
            <rect
              x={x}
              y={y}
              width={nodeW}
              height={nodeH}
              rx={4}
              fill="rgba(23,37,84,0.025)"
              stroke="rgba(23,37,84,0.32)"
              strokeWidth={1.2}
            />
            {/* Step number badge */}
            <rect
              x={x + 6}
              y={y + 6}
              width={16}
              height={13}
              rx={2}
              fill="#172554"
            />
            <text
              x={x + 14}
              y={y + 15.5}
              textAnchor="middle"
              fontSize="8"
              fontWeight="700"
              fill="#ffffff"
            >
              {idx + 1}
            </text>

            {/* Optional spec badge (e.g. 1,300 °C) */}
            {step.spec && (
              <text
                x={x + nodeW - 6}
                y={y + 15}
                textAnchor="end"
                fontSize="7.2"
                fontWeight="700"
                fill="#b45309"
              >
                {step.spec}
              </text>
            )}

            {/* Node Title */}
            {titleLines.map((line, lIdx) => (
              <text
                key={`t-${lIdx}`}
                x={cx}
                y={titleStartY + lIdx * 10}
                textAnchor="middle"
                fontSize={cols === 4 ? 8 : 8.8}
                fontWeight="700"
                fill="#172554"
              >
                {line}
              </text>
            ))}

            {/* Short Keyword Cue */}
            {detailLines.map((line, lIdx) => (
              <text
                key={`d-${lIdx}`}
                x={cx}
                y={detailStartY + lIdx * 9.5}
                textAnchor="middle"
                fontSize={cols === 4 ? 6.8 : 7.4}
                fill="rgba(23,37,84,0.6)"
              >
                {line}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
};

const MapVisual = ({
  visual,
}: {
  visual: Extract<WritingSingleVisual, { kind: "map" }>;
}) => {
  return (
    <div className="grid grid-cols-1 gap-3">
      {visual.panels.map((panel) => (
        <div
          key={panel.label}
          className="rounded-sm border border-blue-950/15 bg-white p-3 space-y-2"
        >
          <div className="flex items-center justify-between text-[10px] uppercase tracking-widest font-bold text-blue-950/65">
            <span>{panel.label}</span>
            {visual.showCompass && (
              <span className="text-[9px] text-blue-950/40">↑ N</span>
            )}
          </div>
          <svg
            viewBox="0 0 300 200"
            role="img"
            aria-label={`${visual.title} — ${panel.label}`}
            className="w-full h-auto block select-none rounded-xs border border-blue-950/10 bg-slate-50/40"
          >
            {panel.zones.map((zone, idx) => {
              const style = MAP_ZONE_STYLES[zone.tone ?? "building"];
              const lines = zone.label.split("\n");
              const cx = zone.x + zone.w / 2;
              const cy = zone.y + zone.h / 2;
              const lineHeight = 10.5;
              const startY = cy - ((lines.length - 1) * lineHeight) / 2 + 3;
              const fontSize = zone.w < 58 || zone.h < 28 ? 7.5 : 8.8;

              return (
                <g key={`${zone.label}-${idx}`}>
                  <title>{zone.label.replace(/\n/g, " ")}</title>
                  <rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.w}
                    height={zone.h}
                    rx={zone.tone === "road" ? 0 : 3}
                    fill={style.fill}
                    stroke={style.stroke}
                    strokeWidth={zone.tone === "road" ? 0.8 : 1.2}
                    strokeDasharray={style.dash}
                  />
                  {lines.map((line, lIdx) => (
                    <text
                      key={lIdx}
                      x={cx}
                      y={startY + lIdx * lineHeight}
                      textAnchor="middle"
                      fontSize={fontSize}
                      fontWeight={zone.tone === "road" ? "500" : "600"}
                      fill={style.text}
                    >
                      {line}
                    </text>
                  ))}
                </g>
              );
            })}
          </svg>
        </div>
      ))}
    </div>
  );
};

const SingleVisualBody = ({ visual }: { visual: WritingSingleVisual }) => {
  switch (visual.kind) {
    case "line":
      return <LineVisual visual={visual} />;
    case "bar":
      return <BarVisual visual={visual} />;
    case "pie":
      return <PieVisual visual={visual} />;
    case "table":
      return <TableVisual visual={visual} />;
    case "process":
      return <ProcessVisual visual={visual} />;
    case "diagram":
      return <WritingDiagram diagramId={visual.diagramId} title={visual.title} />;
    case "map":
      return <MapVisual visual={visual} />;
  }
};

const VisualContent = ({ visual }: Props) => {
  if (visual.kind === "combo") {
    return (
      <div className="space-y-5">
        {visual.items.map((item, idx) => (
          <div
            key={`${item.title}-${idx}`}
            className={
              idx > 0
                ? "pt-4 border-t border-dashed border-blue-950/15 space-y-2.5"
                : "space-y-2.5"
            }
          >
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-950/75">
                {item.title}
              </div>
              {item.subtitle && (
                <div className="text-[10px] text-blue-950/45">
                  {item.subtitle}
                </div>
              )}
            </div>
            <SingleVisualBody visual={item} />
          </div>
        ))}
      </div>
    );
  }

  return <SingleVisualBody visual={visual} />;
};

export const WritingVisual = ({ visual }: Props) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const openModal = () => {
    dialogRef.current?.showModal();
  };

  const closeModal = () => {
    dialogRef.current?.close();
  };

  return (
    <>
      <figure className="p-4 rounded-md border border-blue-950/15 bg-blue-950/[0.015] space-y-3">
        <figcaption className="flex items-start justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs sm:text-sm font-bold text-blue-950">
              {visual.title}
            </div>
            {visual.subtitle && (
              <div className="text-[11px] text-blue-950/50">
                {visual.subtitle}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={openModal}
            aria-label={`Expand ${visual.title}`}
            title="Expand"
            className="p-1.5 rounded-md border border-blue-950/15 bg-white text-blue-950/55 hover:text-blue-950 hover:border-blue-950/40 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
          >
            <Maximize2 size={13} />
          </button>
        </figcaption>

        <VisualContent visual={visual} />
      </figure>

      <dialog
        ref={dialogRef}
        onClick={(e) => {
          if (e.target === dialogRef.current) closeModal();
        }}
        className="m-auto w-[min(56rem,calc(100vw-2rem))] max-h-[90dvh] rounded-md border border-blue-950/20 bg-white p-5 sm:p-6 shadow-2xl backdrop:bg-blue-950/35 backdrop:backdrop-blur-[2px] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4 pb-4 mb-4 border-b border-blue-950/10">
          <div className="space-y-0.5 min-w-0">
            <div className="text-sm sm:text-base font-bold text-blue-950">
              {visual.title}
            </div>
            {visual.subtitle && (
              <div className="text-xs text-blue-950/50">{visual.subtitle}</div>
            )}
          </div>

          <button
            type="button"
            onClick={closeModal}
            aria-label="Close expanded view"
            className="p-1.5 rounded-md border border-blue-950/15 text-blue-950/60 hover:text-blue-950 hover:bg-blue-950/5 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-950"
          >
            <X size={15} />
          </button>
        </div>

        <VisualContent visual={visual} />
      </dialog>
    </>
  );
};

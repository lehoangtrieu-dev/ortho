import { useId } from "react";
import type { WritingDiagramId } from "../types";

interface Props {
  diagramId: WritingDiagramId;
  title: string;
}

const SmokeryDiagram = ({ title }: { title: string }) => {
  const id = useId();
  const airArrow = `${id}-air`;
  const smokeArrow = `${id}-smoke`;

  return (
    <svg
      viewBox="8 4 492 258"
      role="img"
      aria-label={title}
      className="w-full h-auto block select-none rounded-xs border border-blue-950/10 bg-white"
    >
      <defs>
        <marker
          id={airArrow}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb" />
        </marker>
        <marker
          id={smokeArrow}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706" />
        </marker>
      </defs>

      {/* Underground earth shading */}
      <rect x="8" y="140" width="492" height="122" fill="rgba(23,37,84,0.04)" />
      <line
        x1="8"
        y1="140"
        x2="500"
        y2="140"
        stroke="rgba(23,37,84,0.35)"
        strokeWidth="1.5"
      />
      <text
        x="161"
        y="156"
        textAnchor="middle"
        fontSize="8.4"
        fontWeight="700"
        fill="rgba(23,37,84,0.48)"
      >
        GROUND LEVEL
      </text>

      {/* Rising angled flue pipe */}
      <polygon
        points="290,174 394,122 406,134 290,194"
        fill="#fff7ed"
        stroke="#172554"
        strokeWidth="1.3"
      />
      <line
        x1="298"
        y1="181"
        x2="372"
        y2="143"
        stroke="#d97706"
        strokeWidth="1.8"
        markerEnd={`url(#${smokeArrow})`}
      />
      <text
        x="338"
        y="198"
        textAnchor="middle"
        fontSize="9.8"
        fontWeight="600"
        fill="#9a3412"
      >
        Smoke Flue
      </text>

      {/* Pit 1: Air Intake */}
      <rect
        x="36"
        y="140"
        width="88"
        height="96"
        fill="#ffffff"
        stroke="#172554"
        strokeWidth="1.4"
      />
      <rect
        x="30"
        y="128"
        width="100"
        height="9"
        rx="1.5"
        fill="rgba(23,37,84,0.12)"
        stroke="#172554"
        strokeWidth="1.2"
      />
      <text
        x="80"
        y="119"
        textAnchor="middle"
        fontSize="9.8"
        fontWeight="700"
        fill="#172554"
      >
        Wooden Lid
      </text>
      <text
        x="80"
        y="189"
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fill="#172554"
      >
        Air Intake
      </text>
      <text
        x="80"
        y="204"
        textAnchor="middle"
        fontSize="9"
        fill="rgba(23,37,84,0.6)"
      >
        Pit
      </text>

      {/* Fresh Air flow arrow */}
      <path
        d="M 22 96 Q 44 96 54 128 L 54 166"
        fill="none"
        stroke="#2563eb"
        strokeWidth="1.8"
        markerEnd={`url(#${airArrow})`}
      />
      <text x="16" y="87" fontSize="9.8" fontWeight="700" fill="#2563eb">
        Fresh Air
      </text>

      {/* Horizontal connecting pipe */}
      <rect
        x="124"
        y="206"
        width="74"
        height="20"
        fill="#f0f9ff"
        stroke="#172554"
        strokeWidth="1.3"
      />
      <line
        x1="134"
        y1="216"
        x2="186"
        y2="216"
        stroke="#2563eb"
        strokeWidth="1.8"
        markerEnd={`url(#${airArrow})`}
      />
      <text
        x="161"
        y="244"
        textAnchor="middle"
        fontSize="9.6"
        fontWeight="600"
        fill="rgba(23,37,84,0.68)"
      >
        Air Pipe
      </text>

      {/* Pit 2: Firebox */}
      <rect
        x="198"
        y="140"
        width="92"
        height="96"
        fill="#fffbeb"
        stroke="#172554"
        strokeWidth="1.4"
      />
      <rect
        x="192"
        y="128"
        width="104"
        height="9"
        rx="1.5"
        fill="rgba(23,37,84,0.12)"
        stroke="#172554"
        strokeWidth="1.2"
      />
      <text
        x="244"
        y="119"
        textAnchor="middle"
        fontSize="9.8"
        fontWeight="700"
        fill="#172554"
      >
        Lid
      </text>
      <text
        x="244"
        y="169"
        textAnchor="middle"
        fontSize="10.2"
        fontWeight="700"
        fill="#9a3412"
      >
        Firebox
      </text>
      <rect
        x="212"
        y="214"
        width="64"
        height="9"
        rx="4"
        fill="rgba(217,119,6,0.35)"
        stroke="#b45309"
        strokeWidth="1"
      />
      <rect
        x="218"
        y="203"
        width="52"
        height="9"
        rx="4"
        fill="rgba(217,119,6,0.25)"
        stroke="#b45309"
        strokeWidth="1"
      />
      <text
        x="244"
        y="253"
        textAnchor="middle"
        fontSize="9.8"
        fontWeight="600"
        fill="#9a3412"
      >
        Burning Logs
      </text>

      {/* Brick Base */}
      <rect
        x="346"
        y="126"
        width="140"
        height="14"
        fill="#e2e8f0"
        stroke="#172554"
        strokeWidth="1.2"
      />
      <line x1="381" y1="126" x2="381" y2="140" stroke="rgba(23,37,84,0.3)" />
      <line x1="416" y1="126" x2="416" y2="140" stroke="rgba(23,37,84,0.3)" />
      <line x1="451" y1="126" x2="451" y2="140" stroke="rgba(23,37,84,0.3)" />
      <text
        x="416"
        y="158"
        textAnchor="middle"
        fontSize="9.6"
        fontWeight="600"
        fill="rgba(23,37,84,0.68)"
      >
        Brick Base
      </text>

      {/* Above-Ground Wooden Smoking Box */}
      <rect
        x="356"
        y="36"
        width="120"
        height="90"
        rx="2"
        fill="#ffffff"
        stroke="#172554"
        strokeWidth="1.5"
      />
      <rect
        x="404"
        y="24"
        width="24"
        height="12"
        fill="#fff7ed"
        stroke="#172554"
        strokeWidth="1.2"
      />
      <line
        x1="416"
        y1="32"
        x2="416"
        y2="11"
        stroke="#d97706"
        strokeWidth="1.7"
        markerEnd={`url(#${smokeArrow})`}
      />
      <text x="454" y="20" fontSize="9.8" fontWeight="700" fill="#9a3412">
        Vent
      </text>

      {/* Hanging Rod & Food */}
      <line x1="366" y1="54" x2="466" y2="54" stroke="#172554" strokeWidth="1.5" />
      {[386, 416, 446].map((cx) => (
        <g key={cx}>
          <line x1={cx} y1="54" x2={cx} y2="62" stroke="#172554" strokeWidth="1" />
          <ellipse
            cx={cx}
            cy="79"
            rx="8"
            ry="15"
            fill="rgba(23,37,84,0.08)"
            stroke="#172554"
            strokeWidth="1.2"
          />
        </g>
      ))}
      <text
        x="416"
        y="115"
        textAnchor="middle"
        fontSize="9.6"
        fontWeight="700"
        fill="#172554"
      >
        Smoking Box (Food)
      </text>
    </svg>
  );
};

const FlashlightDiagram = ({ title }: { title: string }) => {
  const id = useId();
  const currArrow = `${id}-curr`;

  return (
    <svg
      viewBox="20 20 494 232"
      role="img"
      aria-label={title}
      className="w-full h-auto block select-none rounded-xs border border-blue-950/10 bg-white"
    >
      <defs>
        <marker
          id={currArrow}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb" />
        </marker>
      </defs>

      <path
        d="M 42 74 L 368 74 L 426 48 L 434 48 L 434 206 L 426 206 L 368 180 L 42 180 Q 32 180 32 170 L 32 84 Q 32 74 42 74 Z"
        fill="rgba(23,37,84,0.03)"
        stroke="#172554"
        strokeWidth="1.8"
      />
      <rect
        x="32"
        y="74"
        width="18"
        height="106"
        rx="3"
        fill="rgba(23,37,84,0.12)"
        stroke="#172554"
        strokeWidth="1.4"
      />
      <polyline
        points="50,127 59,113 67,141 75,113 83,141 90,127"
        fill="none"
        stroke="#172554"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <polyline
        points="55,141 55,168 182,168"
        fill="none"
        stroke="#2563eb"
        strokeWidth="2"
        markerEnd={`url(#${currArrow})`}
      />

      {/* Battery 1 */}
      <rect
        x="92"
        y="96"
        width="102"
        height="62"
        rx="4"
        fill="#ffffff"
        stroke="#172554"
        strokeWidth="1.4"
      />
      <rect x="194" y="117" width="7" height="20" rx="1.5" fill="#172554" />
      <text x="102" y="131" fontSize="11.5" fontWeight="700" fill="rgba(23,37,84,0.5)">
        −
      </text>
      <text x="143" y="130" textAnchor="middle" fontSize="9.6" fontWeight="700" fill="#172554">
        1.5V Battery
      </text>
      <text x="180" y="131" fontSize="11.5" fontWeight="700" fill="#172554">
        +
      </text>

      {/* Battery 2 */}
      <rect
        x="203"
        y="96"
        width="102"
        height="62"
        rx="4"
        fill="#ffffff"
        stroke="#172554"
        strokeWidth="1.4"
      />
      <rect x="305" y="117" width="7" height="20" rx="1.5" fill="#172554" />
      <text x="213" y="131" fontSize="11.5" fontWeight="700" fill="rgba(23,37,84,0.5)">
        −
      </text>
      <text x="254" y="130" textAnchor="middle" fontSize="9.6" fontWeight="700" fill="#172554">
        1.5V Battery
      </text>
      <text x="291" y="131" fontSize="11.5" fontWeight="700" fill="#172554">
        +
      </text>

      {/* Slide Switch */}
      <rect
        x="184"
        y="163"
        width="68"
        height="22"
        rx="3"
        fill="#fff7ed"
        stroke="#d97706"
        strokeWidth="1.5"
      />
      <rect x="200" y="176" width="36" height="10" rx="2" fill="#d97706" />
      <text x="218" y="173" textAnchor="middle" fontSize="8.4" fontWeight="700" fill="#9a3412">
        ON / OFF
      </text>

      <polyline
        points="252,168 360,168 360,136"
        fill="none"
        stroke="#2563eb"
        strokeWidth="2"
        markerEnd={`url(#${currArrow})`}
      />
      <line x1="312" y1="127" x2="346" y2="127" stroke="#172554" strokeWidth="2" />

      <path
        d="M 422 56 Q 354 88 354 127 Q 354 166 422 198"
        fill="none"
        stroke="#172554"
        strokeWidth="1.6"
        strokeDasharray="4 2"
      />

      <circle cx="364" cy="127" r="14" fill="rgba(245,158,11,0.2)" />
      <circle cx="364" cy="127" r="8" fill="#f59e0b" stroke="#b45309" strokeWidth="1.4" />

      <rect
        x="426"
        y="52"
        width="8"
        height="150"
        rx="2"
        fill="#f0f9ff"
        stroke="#0284c7"
        strokeWidth="1.4"
      />

      <line x1="444" y1="88" x2="504" y2="72" stroke="#d97706" strokeWidth="1.6" strokeDasharray="5 3" />
      <line x1="444" y1="127" x2="508" y2="127" stroke="#d97706" strokeWidth="1.8" strokeDasharray="5 3" />
      <line x1="444" y1="166" x2="504" y2="182" stroke="#d97706" strokeWidth="1.6" strokeDasharray="5 3" />

      <line x1="122" y1="46" x2="122" y2="74" stroke="rgba(23,37,84,0.35)" strokeDasharray="2 2" />
      <text x="122" y="38" textAnchor="middle" fontSize="10" fontWeight="700" fill="#172554">
        Plastic Casing
      </text>

      <line x1="364" y1="46" x2="364" y2="112" stroke="rgba(23,37,84,0.35)" strokeDasharray="2 2" />
      <text x="364" y="38" textAnchor="middle" fontSize="10" fontWeight="700" fill="#9a3412">
        LED &amp; Reflector
      </text>

      <text x="480" y="113" textAnchor="middle" fontSize="10" fontWeight="700" fill="#b45309">
        Light
      </text>
      <text x="480" y="147" textAnchor="middle" fontSize="10" fontWeight="700" fill="#b45309">
        Beam
      </text>

      <line x1="72" y1="146" x2="72" y2="210" stroke="rgba(23,37,84,0.35)" strokeDasharray="2 2" />
      <text x="72" y="225" textAnchor="middle" fontSize="10" fontWeight="700" fill="#172554">
        Metal Spring
      </text>

      <line x1="218" y1="188" x2="218" y2="210" stroke="rgba(23,37,84,0.35)" strokeDasharray="2 2" />
      <text x="218" y="225" textAnchor="middle" fontSize="10" fontWeight="700" fill="#9a3412">
        Slide Switch
      </text>
      <text x="218" y="240" textAnchor="middle" fontSize="8.8" fill="rgba(23,37,84,0.62)">
        Closes circuit when ON
      </text>

      <line x1="316" y1="170" x2="316" y2="210" stroke="rgba(23,37,84,0.35)" strokeDasharray="2 2" />
      <text x="316" y="225" textAnchor="middle" fontSize="10" fontWeight="700" fill="#2563eb">
        Metal Strip
      </text>

      <line x1="430" y1="202" x2="430" y2="218" stroke="rgba(23,37,84,0.35)" strokeDasharray="2 2" />
      <text x="430" y="233" textAnchor="middle" fontSize="10" fontWeight="700" fill="#075985">
        Lens
      </text>
    </svg>
  );
};

const SolarWaterDiagram = ({ title }: { title: string }) => {
  const id = useId();
  const waterArrow = `${id}-water`;
  const powerArrow = `${id}-power`;

  return (
    <svg
      viewBox="4 14 510 262"
      role="img"
      aria-label={title}
      className="w-full h-auto block select-none rounded-xs border border-blue-950/10 bg-white"
    >
      <defs>
        <marker
          id={waterArrow}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#0284c7" />
        </marker>
        <marker
          id={powerArrow}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706" />
        </marker>
      </defs>

      <rect x="4" y="196" width="510" height="80" fill="rgba(23,37,84,0.04)" />
      <rect x="4" y="236" width="510" height="40" fill="#f0f9ff" />
      <line x1="4" y1="196" x2="514" y2="196" stroke="rgba(23,37,84,0.35)" strokeWidth="1.5" />
      <line
        x1="4"
        y1="236"
        x2="514"
        y2="236"
        stroke="rgba(2,132,199,0.35)"
        strokeDasharray="4 3"
      />
      <text x="12" y="187" fontSize="8.6" fontWeight="700" fill="rgba(23,37,84,0.48)">
        GROUND
      </text>
      <text x="90" y="264" textAnchor="middle" fontSize="9.6" fontWeight="700" fill="#075985">
        Underground Water
      </text>

      <circle cx="44" cy="30" r="11" fill="#fef3c7" stroke="#d97706" strokeWidth="1.4" />
      <line
        x1="56"
        y1="38"
        x2="72"
        y2="52"
        stroke="#d97706"
        strokeWidth="1.4"
        markerEnd={`url(#${powerArrow})`}
      />
      <text x="84" y="34" fontSize="9.8" fontWeight="700" fill="#b45309">
        Sunlight
      </text>

      <polygon
        points="28,74 114,52 124,90 38,112"
        fill="rgba(37,99,235,0.14)"
        stroke="#172554"
        strokeWidth="1.6"
      />
      <line x1="57" y1="67" x2="67" y2="104" stroke="rgba(23,37,84,0.3)" />
      <line x1="86" y1="59" x2="96" y2="97" stroke="rgba(23,37,84,0.3)" />
      <line x1="33" y1="93" x2="119" y2="71" stroke="rgba(23,37,84,0.3)" />
      <line x1="76" y1="102" x2="76" y2="196" stroke="#172554" strokeWidth="3" />
      <text x="76" y="129" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#172554">
        Solar Panel
      </text>

      <polyline
        points="114,94 114,158 134,158"
        fill="none"
        stroke="#d97706"
        strokeWidth="1.7"
        strokeDasharray="4 2"
        markerEnd={`url(#${powerArrow})`}
      />
      <rect
        x="136"
        y="142"
        width="64"
        height="32"
        rx="3"
        fill="#fffbeb"
        stroke="#d97706"
        strokeWidth="1.4"
      />
      <text x="168" y="161" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#9a3412">
        Converter
      </text>
      <polyline
        points="168,174 168,244 198,244"
        fill="none"
        stroke="#d97706"
        strokeWidth="1.6"
        strokeDasharray="4 2"
        markerEnd={`url(#${powerArrow})`}
      />

      <rect
        x="200"
        y="196"
        width="36"
        height="68"
        fill="#ffffff"
        stroke="#172554"
        strokeWidth="1.3"
      />
      <rect
        x="206"
        y="228"
        width="24"
        height="26"
        rx="2"
        fill="rgba(23,37,84,0.14)"
        stroke="#172554"
        strokeWidth="1.3"
      />
      <text x="288" y="246" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#172554">
        Bore Pump
      </text>
      <line x1="230" y1="242" x2="250" y2="242" stroke="rgba(23,37,84,0.35)" strokeDasharray="2 2" />

      <polyline
        points="218,228 218,54 294,54"
        fill="none"
        stroke="#0284c7"
        strokeWidth="2.4"
        markerEnd={`url(#${waterArrow})`}
      />
      <text x="256" y="108" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#0284c7">
        Raw Water ↑
      </text>

      <line x1="312" y1="152" x2="306" y2="196" stroke="#78350f" strokeWidth="3" />
      <line x1="406" y1="152" x2="412" y2="196" stroke="#78350f" strokeWidth="3" />
      <line x1="308" y1="176" x2="410" y2="176" stroke="#78350f" strokeWidth="2" />
      <text x="359" y="191" textAnchor="middle" fontSize="9" fontWeight="600" fill="rgba(23,37,84,0.68)">
        Wooden Stand
      </text>

      <rect
        x="298"
        y="40"
        width="122"
        height="112"
        rx="3"
        fill="#ffffff"
        stroke="#172554"
        strokeWidth="1.6"
      />
      <rect x="300" y="48" width="118" height="26" fill="rgba(2,132,199,0.12)" />
      <rect
        x="300"
        y="74"
        width="118"
        height="36"
        fill="#fffbeb"
        stroke="rgba(217,119,6,0.45)"
        strokeDasharray="3 2"
      />
      <text x="359" y="95" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#9a3412">
        Sand &amp; Charcoal Filter
      </text>
      <rect x="300" y="110" width="118" height="40" fill="#e0f2fe" />
      <text x="359" y="134" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#075985">
        Clean Water
      </text>
      <text x="359" y="30" textAnchor="middle" fontSize="10" fontWeight="700" fill="#172554">
        Elevated Tank
      </text>

      <polyline points="420,136 468,136 468,150" fill="none" stroke="#0284c7" strokeWidth="2.2" />
      <rect x="462" y="148" width="12" height="6" rx="1" fill="#172554" />
      <line x1="468" y1="156" x2="468" y2="168" stroke="#0284c7" strokeWidth="1.6" strokeDasharray="2 2" />
      <text x="484" y="149" fontSize="9.8" fontWeight="700" fill="#172554">
        Tap
      </text>

      <rect
        x="452"
        y="170"
        width="32"
        height="26"
        rx="2"
        fill="#e0f2fe"
        stroke="#172554"
        strokeWidth="1.4"
      />
      <text x="468" y="214" textAnchor="middle" fontSize="9.4" fontWeight="700" fill="#172554">
        Container
      </text>
    </svg>
  );
};

const WireDiagram = ({ title }: { title: string }) => {
  const id = useId();
  const arrow = `${id}-wire-arr`;

  return (
    <svg
      viewBox="8 14 504 268"
      role="img"
      aria-label={title}
      className="w-full h-auto block select-none rounded-xs border border-blue-950/10 bg-white"
    >
      <defs>
        <marker
          id={arrow}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#172554" />
        </marker>
      </defs>

      {/* Row 1 Arrows: 1 -> 2 -> 3 -> 4 */}
      <line x1="108" y1="62" x2="144" y2="62" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      <line x1="238" y1="62" x2="274" y2="62" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      <line x1="368" y1="62" x2="404" y2="62" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />

      {/* Vertical drop 4 -> 5 */}
      <line x1="454" y1="130" x2="454" y2="160" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />

      {/* Row 2 Arrows: 5 -> 6 -> 7 -> 8 (right to left) */}
      <line x1="406" y1="208" x2="370" y2="208" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      <line x1="276" y1="208" x2="240" y2="208" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      <line x1="146" y1="208" x2="110" y2="208" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />

      {/* 1. Coal & Iron Ore Hopper */}
      <g transform="translate(20, 18)">
        <polygon points="12,18 76,18 58,56 30,56" fill="rgba(23,37,84,0.06)" stroke="#172554" strokeWidth="1.4" />
        <circle cx="32" cy="12" r="4.5" fill="#172554" />
        <circle cx="44" cy="9" r="5" fill="#475569" />
        <circle cx="56" cy="13" r="4.5" fill="#b45309" />
        <line x1="44" y1="56" x2="44" y2="69" stroke="#172554" strokeWidth="1.4" strokeDasharray="2 2" />
        <text x="44" y="88" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#172554">
          1. Coal &amp; Ore
        </text>
        <text x="44" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Raw materials
        </text>
      </g>

      {/* 2. Blast Furnace (1,300 °C) */}
      <g transform="translate(150, 18)">
        <polygon points="28,8 60,8 68,58 20,58" fill="#fff7ed" stroke="#172554" strokeWidth="1.4" />
        <rect x="22" y="42" width="44" height="16" fill="rgba(234,88,12,0.35)" />
        <path d="M 36 38 Q 44 26 52 38" fill="none" stroke="#d97706" strokeWidth="1.6" />
        <text x="44" y="72" textAnchor="middle" fontSize="9" fontWeight="700" fill="#b45309">
          1,300 °C
        </text>
        <text x="44" y="88" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#172554">
          2. Furnace
        </text>
        <text x="44" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Molten iron
        </text>
      </g>

      {/* 3. Casting into Billets */}
      <g transform="translate(280, 18)">
        <path d="M 24 14 L 54 14 L 50 32 L 28 32 Z" fill="#fff7ed" stroke="#172554" strokeWidth="1.3" />
        <line x1="39" y1="32" x2="39" y2="48" stroke="#d97706" strokeWidth="2.5" />
        <rect x="14" y="48" width="60" height="16" rx="2" fill="rgba(23,37,84,0.14)" stroke="#172554" strokeWidth="1.4" />
        <text x="44" y="88" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#172554">
          3. Casting
        </text>
        <text x="44" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Steel billets
        </text>
      </g>

      {/* 4. Hot Rolling */}
      <g transform="translate(410, 18)">
        <circle cx="44" cy="24" r="13" fill="rgba(23,37,84,0.08)" stroke="#172554" strokeWidth="1.4" />
        <circle cx="44" cy="56" r="13" fill="rgba(23,37,84,0.08)" stroke="#172554" strokeWidth="1.4" />
        <rect x="8" y="36" width="32" height="8" fill="rgba(234,88,12,0.35)" stroke="#9a3412" strokeWidth="1" />
        <rect x="40" y="38.5" width="38" height="3.5" fill="#172554" />
        <text x="44" y="88" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#172554">
          4. Hot Rolling
        </text>
        <text x="44" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Thin rods
        </text>
      </g>

      {/* 5. Acid Pickling (Bottom Right) */}
      <g transform="translate(410, 164)">
        <rect x="12" y="24" width="64" height="40" rx="2" fill="#f0f9ff" stroke="#172554" strokeWidth="1.4" />
        <path d="M 12 36 Q 28 31 44 36 T 76 36" fill="none" stroke="#0284c7" strokeWidth="1.4" />
        <line x1="22" y1="14" x2="44" y2="52" stroke="#172554" strokeWidth="2.4" />
        <line x1="66" y1="14" x2="44" y2="52" stroke="#172554" strokeWidth="2.4" />
        <text x="44" y="85" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#172554">
          5. Acid Bath
        </text>
        <text x="44" y="99" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Removes rust
        </text>
      </g>

      {/* 6. Wire Drawing Dies */}
      <g transform="translate(280, 164)">
        <polygon points="56,16 32,32 32,52 56,66" fill="rgba(23,37,84,0.1)" stroke="#172554" strokeWidth="1.4" />
        <line x1="78" y1="42" x2="54" y2="42" stroke="#172554" strokeWidth="4" />
        <line x1="54" y1="42" x2="10" y2="42" stroke="#2563eb" strokeWidth="1.6" />
        <text x="44" y="85" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#172554">
          6. Wire Dies
        </text>
        <text x="44" y="99" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Drawn thinner
        </text>
      </g>

      {/* 7. Annealing Furnace */}
      <g transform="translate(150, 164)">
        <path d="M 14 62 L 14 34 Q 44 10 74 34 L 74 62 Z" fill="#fff7ed" stroke="#172554" strokeWidth="1.4" />
        <path d="M 28 52 Q 36 40 44 52 T 60 52" fill="none" stroke="#d97706" strokeWidth="1.8" />
        <text x="44" y="85" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#172554">
          7. Annealing
        </text>
        <text x="44" y="99" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Heat treatment
        </text>
      </g>

      {/* 8. Coiling onto Spools */}
      <g transform="translate(20, 164)">
        <rect x="18" y="18" width="8" height="48" rx="1.5" fill="rgba(23,37,84,0.18)" stroke="#172554" strokeWidth="1.3" />
        <rect x="62" y="18" width="8" height="48" rx="1.5" fill="rgba(23,37,84,0.18)" stroke="#172554" strokeWidth="1.3" />
        <rect x="26" y="26" width="36" height="32" fill="rgba(37,99,235,0.12)" stroke="#172554" strokeWidth="1.3" />
        <line x1="26" y1="34" x2="62" y2="34" stroke="#2563eb" strokeWidth="1.2" />
        <line x1="26" y1="42" x2="62" y2="42" stroke="#2563eb" strokeWidth="1.2" />
        <line x1="26" y1="50" x2="62" y2="50" stroke="#2563eb" strokeWidth="1.2" />
        <text x="44" y="85" textAnchor="middle" fontSize="9.8" fontWeight="700" fill="#172554">
          8. Wire Spool
        </text>
        <text x="44" y="99" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Coiled &amp; packed
        </text>
      </g>
    </svg>
  );
};

const IglooDiagram = ({ title }: { title: string }) => {
  const id = useId();
  const arrow = `${id}-igloo-arr`;

  return (
    <svg
      viewBox="12 12 496 270"
      role="img"
      aria-label={title}
      className="w-full h-auto block select-none rounded-xs border border-blue-950/10 bg-white"
    >
      <defs>
        <marker
          id={arrow}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#172554" />
        </marker>
      </defs>

      {/* Row 1 arrows: 1 -> 2 -> 3 */}
      <line x1="154" y1="64" x2="188" y2="64" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      <line x1="330" y1="64" x2="364" y2="64" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      {/* Vertical drop 3 -> 4 */}
      <line x1="436" y1="130" x2="436" y2="158" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      {/* Row 2 arrows: 4 -> 5 -> 6 (right to left) */}
      <line x1="364" y1="210" x2="330" y2="210" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      <line x1="188" y1="210" x2="154" y2="210" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />

      {/* 1. Cut Snow Blocks */}
      <g transform="translate(26, 16)">
        <rect x="14" y="40" width="44" height="22" rx="1.5" fill="#f0f9ff" stroke="#172554" strokeWidth="1.4" />
        <rect x="64" y="40" width="44" height="22" rx="1.5" fill="#f0f9ff" stroke="#172554" strokeWidth="1.4" />
        <rect x="38" y="18" width="44" height="22" rx="1.5" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.4" />
        <path d="M 88 16 L 116 30 L 112 35 L 84 21 Z" fill="rgba(23,37,84,0.18)" stroke="#172554" strokeWidth="1.2" />
        <text x="61" y="77" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#075985">
          40 × 15 × 20 cm
        </text>
        <text x="61" y="94" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          1. Cut Snow Blocks
        </text>
        <text x="61" y="108" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Hard-packed snow
        </text>
      </g>

      {/* 2. Spiral Base Ring */}
      <g transform="translate(198, 16)">
        <ellipse cx="62" cy="46" rx="48" ry="20" fill="#f0f9ff" stroke="#172554" strokeWidth="1.5" />
        <ellipse cx="62" cy="46" rx="30" ry="11" fill="#ffffff" stroke="#0284c7" strokeWidth="1.2" strokeDasharray="3 2" />
        <line x1="62" y1="26" x2="62" y2="35" stroke="#172554" strokeWidth="1.2" />
        <line x1="108" y1="46" x2="92" y2="46" stroke="#172554" strokeWidth="1.2" />
        <line x1="14" y1="46" x2="32" y2="46" stroke="#172554" strokeWidth="1.2" />
        <text x="62" y="94" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          2. Spiral Base Ring
        </text>
        <text x="62" y="108" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Bevelled edges
        </text>
      </g>

      {/* 3. Dome + Keystone */}
      <g transform="translate(374, 16)">
        <path d="M 16 66 A 46 44 0 0 1 108 66 Z" fill="#f0f9ff" stroke="#172554" strokeWidth="1.5" />
        <line x1="22" y1="48" x2="102" y2="48" stroke="rgba(23,37,84,0.3)" />
        <line x1="34" y1="32" x2="90" y2="32" stroke="rgba(23,37,84,0.3)" />
        <polygon points="52,10 72,10 68,24 56,24" fill="#fff7ed" stroke="#d97706" strokeWidth="1.5" />
        <text x="62" y="94" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          3. Dome &amp; Keystone
        </text>
        <text x="62" y="108" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Inward tiers sealed
        </text>
      </g>

      {/* 4. Entrance Tunnel (Bottom Right) */}
      <g transform="translate(374, 160)">
        <line x1="6" y1="54" x2="118" y2="54" stroke="rgba(23,37,84,0.35)" strokeWidth="1.2" />
        <path d="M 28 54 A 38 36 0 0 1 104 54" fill="#f0f9ff" stroke="#172554" strokeWidth="1.5" />
        <path d="M 12 54 L 12 40 Q 24 36 34 40 L 34 66 L 12 66 Z" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.4" />
        <text x="62" y="88" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          4. Entrance Tunnel
        </text>
        <text x="62" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Dug below wall
        </text>
      </g>

      {/* 5. Seal Exterior Gaps */}
      <g transform="translate(198, 160)">
        <path d="M 16 62 A 46 44 0 0 1 108 62 Z" fill="#f0f9ff" stroke="#172554" strokeWidth="1.5" />
        <path
          d="M 11 62 A 51 49 0 0 1 113 62"
          fill="none"
          stroke="#0284c7"
          strokeWidth="2.2"
          strokeDasharray="4 3"
        />
        <text x="62" y="88" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          5. Pack Loose Snow
        </text>
        <text x="62" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Smooths &amp; insulates
        </text>
      </g>

      {/* 6. Finished Cutaway */}
      <g transform="translate(26, 160)">
        <path d="M 18 64 A 46 44 0 0 1 110 64 Z" fill="#fffbeb" stroke="#172554" strokeWidth="1.5" />
        <circle cx="56" cy="26" r="2.4" fill="#0284c7" />
        <circle cx="72" cy="26" r="2.4" fill="#0284c7" />
        <rect x="44" y="46" width="56" height="18" fill="#e0f2fe" stroke="#172554" strokeWidth="1.2" />
        <text x="72" y="58" textAnchor="middle" fontSize="7.6" fontWeight="700" fill="#172554">
          Sleep Shelf
        </text>
        <text x="64" y="88" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          6. Interior &amp; Vents
        </text>
        <text x="64" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Air holes + warm shelf
        </text>
      </g>
    </svg>
  );
};

const ChipboardDiagram = ({ title }: { title: string }) => {
  const id = useId();
  const arrow = `${id}-chip-arr`;

  return (
    <svg
      viewBox="12 12 496 270"
      role="img"
      aria-label={title}
      className="w-full h-auto block select-none rounded-xs border border-blue-950/10 bg-white"
    >
      <defs>
        <marker
          id={arrow}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#172554" />
        </marker>
      </defs>

      <line x1="154" y1="64" x2="188" y2="64" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      <line x1="330" y1="64" x2="364" y2="64" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      <line x1="436" y1="130" x2="436" y2="158" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      <line x1="364" y1="210" x2="330" y2="210" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      <line x1="188" y1="210" x2="154" y2="210" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />

      {/* 1. Harvest & Trim Logs */}
      <g transform="translate(26, 16)">
        <polygon points="34,12 18,46 50,46" fill="#ecfdf5" stroke="#059669" strokeWidth="1.4" />
        <rect x="31" y="46" width="6" height="16" fill="#78350f" />
        <rect x="58" y="48" width="44" height="12" rx="5" fill="#fff7ed" stroke="#9a3412" strokeWidth="1.3" />
        <rect x="62" y="34" width="40" height="12" rx="5" fill="#fff7ed" stroke="#9a3412" strokeWidth="1.3" />
        <text x="61" y="92" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          1. Harvest Logs
        </text>
        <text x="61" y="106" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Fell &amp; trim timber
        </text>
      </g>

      {/* 2. Chipper & Screen */}
      <g transform="translate(198, 16)">
        <polygon points="24,14 100,14 82,42 42,42" fill="rgba(23,37,84,0.08)" stroke="#172554" strokeWidth="1.4" />
        <line x1="30" y1="54" x2="94" y2="54" stroke="#172554" strokeWidth="1.4" strokeDasharray="3 2" />
        <rect x="44" y="59" width="8" height="4" rx="1" fill="#b45309" />
        <rect x="58" y="61" width="9" height="4" rx="1" fill="#b45309" />
        <rect x="72" y="58" width="8" height="4" rx="1" fill="#b45309" />
        <text x="62" y="92" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          2. Chip &amp; Screen
        </text>
        <text x="62" y="106" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Uniform wood chips
        </text>
      </g>

      {/* 3. Kiln Dry & Resin Glue */}
      <g transform="translate(374, 16)">
        <rect x="22" y="26" width="80" height="38" rx="6" fill="#fffbeb" stroke="#d97706" strokeWidth="1.4" />
        <circle cx="48" cy="45" r="6" fill="rgba(37,99,235,0.2)" stroke="#2563eb" strokeWidth="1.2" />
        <circle cx="72" cy="45" r="6" fill="rgba(217,119,6,0.25)" stroke="#b45309" strokeWidth="1.2" />
        <text x="62" y="19" textAnchor="middle" fontSize="9" fontWeight="700" fill="#2563eb">
          + Resin Glue
        </text>
        <text x="62" y="92" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          3. Dry &amp; Blend
        </text>
        <text x="62" y="106" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Kiln-dried + mixed
        </text>
      </g>

      {/* 4. Hot Pressing (Bottom Right) */}
      <g transform="translate(374, 160)">
        <rect x="20" y="16" width="84" height="12" rx="1.5" fill="rgba(23,37,84,0.2)" stroke="#172554" strokeWidth="1.4" />
        <rect x="24" y="34" width="76" height="12" rx="1" fill="#fff7ed" stroke="#d97706" strokeWidth="1.4" />
        <rect x="20" y="52" width="84" height="10" rx="1.5" fill="rgba(23,37,84,0.2)" stroke="#172554" strokeWidth="1.4" />
        <text x="62" y="88" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          4. Hot Press
        </text>
        <text x="62" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Heat &amp; high pressure
        </text>
      </g>

      {/* 5. Sand & Trim Panels */}
      <g transform="translate(198, 160)">
        <polygon points="18,46 42,24 108,24 84,46" fill="#fff7ed" stroke="#172554" strokeWidth="1.4" />
        <line x1="18" y1="51" x2="84" y2="51" stroke="#172554" strokeWidth="1.4" />
        <line x1="84" y1="51" x2="108" y2="29" stroke="#172554" strokeWidth="1.4" />
        <line x1="56" y1="20" x2="56" y2="56" stroke="#2563eb" strokeWidth="1.4" strokeDasharray="3 2" />
        <text x="62" y="88" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          5. Sand &amp; Trim
        </text>
        <text x="62" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Smooth sheet panels
        </text>
      </g>

      {/* 6. Laminate & Furniture */}
      <g transform="translate(26, 160)">
        <rect x="22" y="22" width="80" height="8" rx="1.5" fill="rgba(23,37,84,0.16)" stroke="#172554" strokeWidth="1.4" />
        <rect x="28" y="30" width="6" height="32" fill="#ffffff" stroke="#172554" strokeWidth="1.3" />
        <rect x="90" y="30" width="6" height="32" fill="#ffffff" stroke="#172554" strokeWidth="1.3" />
        <rect x="66" y="30" width="24" height="22" fill="#ecfdf5" stroke="#059669" strokeWidth="1.2" />
        <text x="62" y="88" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          6. Furniture
        </text>
        <text x="62" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Veneer &amp; assembly
        </text>
      </g>
    </svg>
  );
};

const PaperRecyclingDiagram = ({ title }: { title: string }) => {
  const id = useId();
  const arrow = `${id}-paper-arr`;
  const loopArrow = `${id}-paper-loop`;

  return (
    <svg
      viewBox="12 12 496 284"
      role="img"
      aria-label={title}
      className="w-full h-auto block select-none rounded-xs border border-blue-950/10 bg-white"
    >
      <defs>
        <marker
          id={arrow}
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
          id={loopArrow}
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

      <line x1="154" y1="62" x2="188" y2="62" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      <line x1="330" y1="62" x2="364" y2="62" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      <line x1="436" y1="130" x2="436" y2="174" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      <line x1="364" y1="226" x2="330" y2="226" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />
      <line x1="188" y1="226" x2="154" y2="226" stroke="#172554" strokeWidth="1.5" markerEnd={`url(#${arrow})`} />

      {/* Closed-loop return arrow through open middle corridor */}
      <path
        d="M 88 180 L 88 152 L 260 152 L 260 128"
        fill="none"
        stroke="#0d9488"
        strokeWidth="1.8"
        strokeDasharray="4 3"
        markerEnd={`url(#${loopArrow})`}
      />
      <text x="174" y="145" textAnchor="middle" fontSize="9.4" fontWeight="700" fill="#0d9488">
        Recycled Pulp Loop
      </text>

      {/* 1. Pine Logs -> Pulper */}
      <g transform="translate(26, 16)">
        <polygon points="34,12 18,46 50,46" fill="#ecfdf5" stroke="#059669" strokeWidth="1.4" />
        <rect x="31" y="46" width="6" height="14" fill="#78350f" />
        <rect x="60" y="30" width="44" height="32" rx="3" fill="rgba(23,37,84,0.08)" stroke="#172554" strokeWidth="1.4" />
        <path d="M 62 42 Q 72 37 82 42 T 102 42" fill="none" stroke="#172554" strokeWidth="1.2" />
        <text x="61" y="88" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          1. Debark &amp; Pulp
        </text>
        <text x="61" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Radiata pine logs
        </text>
      </g>

      {/* 2. Paper Machine Rollers */}
      <g transform="translate(198, 16)">
        <circle cx="34" cy="40" r="11" fill="#fff7ed" stroke="#d97706" strokeWidth="1.4" />
        <circle cx="62" cy="40" r="11" fill="#fff7ed" stroke="#d97706" strokeWidth="1.4" />
        <circle cx="94" cy="42" r="16" fill="#ffffff" stroke="#172554" strokeWidth="1.5" />
        <circle cx="94" cy="42" r="6" fill="rgba(23,37,84,0.14)" stroke="#172554" strokeWidth="1" />
        <line x1="22" y1="29" x2="94" y2="26" stroke="#172554" strokeWidth="1.6" />
        <text x="62" y="88" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          2. Paper Machine
        </text>
        <text x="62" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Heated rollers &amp; rolls
        </text>
      </g>

      {/* 3. Print & Collect Newspapers */}
      <g transform="translate(374, 16)">
        <rect x="18" y="20" width="42" height="44" rx="2" fill="#ffffff" stroke="#172554" strokeWidth="1.4" />
        <line x1="24" y1="30" x2="54" y2="30" stroke="#172554" strokeWidth="2" />
        <line x1="24" y1="38" x2="54" y2="38" stroke="rgba(23,37,84,0.4)" />
        <line x1="24" y1="45" x2="48" y2="45" stroke="rgba(23,37,84,0.4)" />
        <polygon points="72,26 106,26 102,64 76,64" fill="#ecfdf5" stroke="#059669" strokeWidth="1.4" />
        <text x="89" y="49" textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#065f46">
          BIN
        </text>
        <text x="62" y="88" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          3. Print &amp; Collect
        </text>
        <text x="62" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Used newspapers
        </text>
      </g>

      {/* 4. De-inking Tank */}
      <g transform="translate(374, 176)">
        <rect x="20" y="24" width="84" height="40" rx="3" fill="#f0f9ff" stroke="#0284c7" strokeWidth="1.4" />
        <circle cx="44" cy="36" r="4" fill="#ffffff" stroke="#0284c7" />
        <circle cx="62" cy="44" r="5" fill="#ffffff" stroke="#0284c7" />
        <circle cx="80" cy="34" r="3.5" fill="#ffffff" stroke="#0284c7" />
        <text x="62" y="18" textAnchor="middle" fontSize="9" fontWeight="700" fill="#075985">
          Water + Soap
        </text>
        <text x="62" y="88" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          4. De-inking
        </text>
        <text x="62" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Lifts ink from fibres
        </text>
      </g>

      {/* 5. Clean & Screen */}
      <g transform="translate(198, 176)">
        <rect x="22" y="22" width="80" height="42" rx="3" fill="#ffffff" stroke="#172554" strokeWidth="1.4" />
        <line x1="24" y1="42" x2="100" y2="42" stroke="#172554" strokeWidth="1.5" strokeDasharray="3 2" />
        <circle cx="44" cy="34" r="2.5" fill="#d97706" />
        <circle cx="68" cy="32" r="2.5" fill="#d97706" />
        <circle cx="84" cy="35" r="2.5" fill="#d97706" />
        <text x="62" y="88" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          5. Clean &amp; Screen
        </text>
        <text x="62" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Removes staples/glue
        </text>
      </g>

      {/* 6. Re-pulping Mixer */}
      <g transform="translate(26, 176)">
        <rect x="24" y="22" width="76" height="42" rx="5" fill="#ecfdf5" stroke="#0d9488" strokeWidth="1.5" />
        <path d="M 38 43 Q 50 32 62 43 T 86 43" fill="none" stroke="#0d9488" strokeWidth="1.8" />
        <text x="62" y="88" textAnchor="middle" fontSize="10.2" fontWeight="700" fill="#172554">
          6. Re-pulping
        </text>
        <text x="62" y="102" textAnchor="middle" fontSize="8.6" fill="rgba(23,37,84,0.62)">
          Fresh recycled fibres
        </text>
      </g>
    </svg>
  );
};

export const WritingDiagram = ({ diagramId, title }: Props) => {
  switch (diagramId) {
    case "smokery":
      return <SmokeryDiagram title={title} />;
    case "flashlight":
      return <FlashlightDiagram title={title} />;
    case "solar-water":
      return <SolarWaterDiagram title={title} />;
    case "wire":
      return <WireDiagram title={title} />;
    case "igloo":
      return <IglooDiagram title={title} />;
    case "chipboard":
      return <ChipboardDiagram title={title} />;
    case "paper-recycling":
      return <PaperRecyclingDiagram title={title} />;
  }
};

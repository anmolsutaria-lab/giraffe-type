import { For, JSXElement, Show } from "solid-js";

import { BossDef } from "../../../test/engine/funbox/boss-fight";

function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (shift: number): number =>
    Math.max(0, Math.min(255, ((n >> shift) & 255) + amount));
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}

/** Original keyboard-themed monsters, one silhouette per boss. */
export function BossPortrait(props: {
  boss: BossDef;
  angry: boolean;
  shield: boolean;
}): JSXElement {
  const body = (): string => props.boss.color;
  const dark = (): string => shade(props.boss.color, -45);
  const light = (): string => shade(props.boss.color, 35);

  return (
    <svg viewBox="0 0 100 100" class="size-full overflow-visible">
      {/* body by shape */}
      <Show
        when={props.boss.shape === "keycap" || props.boss.shape === "crown"}
      >
        <rect x="8" y="18" width="84" height="76" rx="16" fill={dark()}></rect>
        <rect x="15" y="20" width="70" height="62" rx="12" fill={body()}></rect>
        <rect x="22" y="24" width="56" height="10" rx="5" fill={light()}></rect>
      </Show>
      <Show when={props.boss.shape === "crown"}>
        <polygon
          points="22,22 30,2 42,16 50,0 58,16 70,2 78,22"
          fill="#d9b84a"
          style={{
            stroke: shade("#d9b84a", -50),
            "stroke-width": "3",
            "stroke-linejoin": "round",
          }}
        ></polygon>
      </Show>
      <Show when={props.boss.shape === "backspace"}>
        <polygon
          points="4,56 32,18 94,18 94,94 32,94"
          fill={dark()}
          style={{
            stroke: dark(),
            "stroke-width": "8",
            "stroke-linejoin": "round",
          }}
        ></polygon>
        <polygon
          points="12,54 36,22 88,22 88,84 36,84"
          fill={body()}
          style={{
            stroke: body(),
            "stroke-width": "6",
            "stroke-linejoin": "round",
          }}
        ></polygon>
      </Show>
      <Show when={props.boss.shape === "kraken"}>
        <For each={[18, 38, 62, 82]}>
          {(x, i) => (
            <path
              d={`M ${x} 70 Q ${x + (i() % 2 === 0 ? -12 : 12)} 86 ${x} 98`}
              fill="none"
              style={{
                stroke: dark(),
                "stroke-width": "9",
                "stroke-linecap": "round",
              }}
            ></path>
          )}
        </For>
        <path d="M 8 74 Q 8 10 50 10 Q 92 10 92 74 Z" fill={body()}></path>
        <path
          d="M 24 22 Q 50 8 76 22"
          fill="none"
          style={{
            stroke: light(),
            "stroke-width": "6",
            "stroke-linecap": "round",
          }}
        ></path>
        <text
          x="50"
          y="68"
          fill={dark()}
          style={{
            "text-anchor": "middle",
            "font-size": "14px",
            "font-weight": "bold",
          }}
        >
          A
        </text>
      </Show>
      <Show when={props.boss.shape === "bubble"}>
        {/* speech bubble with a tail */}
        <path
          d="M 14 16 H 86 Q 96 16 96 26 V 70 Q 96 80 86 80 H 42 L 22 96 L 26 80 H 14 Q 4 80 4 70 V 26 Q 4 16 14 16 Z"
          fill={body()}
          style={{
            stroke: dark(),
            "stroke-width": "4",
            "stroke-linejoin": "round",
          }}
        ></path>
        <rect
          x="18"
          y="22"
          width="40"
          height="7"
          rx="3.5"
          fill={light()}
        ></rect>
      </Show>
      <Show when={props.boss.shape === "triad"}>
        {/* ctrl, alt, del: three keycaps stacked */}
        <rect x="2" y="56" width="30" height="34" rx="7" fill={dark()}></rect>
        <rect x="5" y="57" width="24" height="26" rx="5" fill={light()}></rect>
        <rect x="68" y="56" width="30" height="34" rx="7" fill={dark()}></rect>
        <rect x="71" y="57" width="24" height="26" rx="5" fill={light()}></rect>
        <rect x="18" y="14" width="64" height="74" rx="12" fill={dark()}></rect>
        <rect x="23" y="16" width="54" height="62" rx="9" fill={body()}></rect>
        <text
          x="50"
          y="30"
          fill={dark()}
          style={{
            "text-anchor": "middle",
            "font-size": "9px",
            "font-weight": "bold",
          }}
        >
          DEL
        </text>
      </Show>
      <Show when={props.boss.shape === "monitor"}>
        {/* a monitor on a stand */}
        <rect x="40" y="82" width="20" height="10" fill={dark()}></rect>
        <rect x="26" y="90" width="48" height="7" rx="3" fill={dark()}></rect>
        <rect x="4" y="10" width="92" height="74" rx="8" fill={dark()}></rect>
        <rect x="10" y="15" width="80" height="62" rx="4" fill={body()}></rect>
        <text
          x="16"
          y="30"
          fill="#f4f1e8"
          style={{ "font-size": "13px", "font-weight": "bold" }}
        >
          :(
        </text>
      </Show>
      <Show when={props.boss.shape === "spacebar"}>
        {/* one very wide key */}
        <rect x="0" y="30" width="100" height="56" rx="14" fill={dark()}></rect>
        <rect x="4" y="31" width="92" height="46" rx="11" fill={body()}></rect>
        <rect
          x="12"
          y="35"
          width="76"
          height="7"
          rx="3.5"
          fill={light()}
        ></rect>
      </Show>
      <Show when={props.boss.shape === "spike"}>
        <polygon
          points="50,2 60,24 84,10 76,36 98,46 78,58 90,84 64,76 54,98 44,76 16,88 24,62 2,52 22,40 10,14 38,24"
          fill={body()}
          style={{
            stroke: dark(),
            "stroke-width": "4",
            "stroke-linejoin": "round",
          }}
        ></polygon>
      </Show>

      {/* face */}
      <g>
        <ellipse
          cx="38"
          cy="50"
          rx="9"
          ry={props.angry ? 6 : 9}
          fill="#f4f1e8"
        ></ellipse>
        <ellipse
          cx="62"
          cy="50"
          rx="9"
          ry={props.angry ? 6 : 9}
          fill="#f4f1e8"
        ></ellipse>
        <circle
          cx={props.angry ? 40 : 39}
          cy="51"
          r="4"
          fill="#1c1c1c"
        ></circle>
        <circle
          cx={props.angry ? 60 : 61}
          cy="51"
          r="4"
          fill="#1c1c1c"
        ></circle>
        <Show when={props.angry}>
          <path
            d="M 27 38 L 46 44"
            style={{
              stroke: "#1c1c1c",
              "stroke-width": "4",
              "stroke-linecap": "round",
            }}
          ></path>
          <path
            d="M 73 38 L 54 44"
            style={{
              stroke: "#1c1c1c",
              "stroke-width": "4",
              "stroke-linecap": "round",
            }}
          ></path>
        </Show>
        <path
          d={props.angry ? "M 38 70 Q 50 62 62 70" : "M 40 66 Q 50 72 60 66"}
          fill="none"
          style={{
            stroke: "#1c1c1c",
            "stroke-width": "4",
            "stroke-linecap": "round",
          }}
        ></path>
      </g>

      {/* shield bubble */}
      <Show when={props.shield}>
        <circle
          cx="50"
          cy="54"
          r="50"
          fill="var(--text-color)"
          style={{
            "fill-opacity": "0.08",
            stroke: "var(--text-color)",
            "stroke-width": "3",
            "stroke-dasharray": "8 6",
          }}
        ></circle>
      </Show>
    </svg>
  );
}

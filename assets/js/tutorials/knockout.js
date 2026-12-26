// Knockout tutorial slides. Each SVG loops every 6 seconds. The plain
// attributes form a complete still for when the animations are removed.
const pink = "#ff5979";
const blue = "#4bdcff";
const yellow = "#ffde43";
const lime = "#a5ff54";
const ink = "#0b0d28";
const font = 'font-family="Bangers, system-ui, sans-serif" font-weight="900"';

// Frames are [seconds, value]. The first and last values hold to the loop ends.
function timing(frames, ease) {
  const all = [...frames];
  if (all[0][0] > 0) all.unshift([0, all[0][1]]);
  if (all.at(-1)[0] < 6) all.push([6, all.at(-1)[1]]);
  const splines = all.slice(1).map(() => ease || ".4 0 .3 1");
  return `values="${all.map((f) => f[1]).join(";")}" keyTimes="${all
    .map((f) => +(f[0] / 6).toFixed(4))
    .join(
      ";",
    )}" calcMode="spline" keySplines="${splines.join(";")}" dur="6s" repeatCount="indefinite"`;
}
const linear = "0 0 1 1";
const animate = (name, frames, ease) =>
  `<animate attributeName="${name}" ${timing(frames, ease)}/>`;
const transform = (type, frames, ease) =>
  `<animateTransform attributeName="transform" type="${type}" ${timing(frames, ease)}/>`;
// Hide the reset to the start of the loop behind a quick fade.
const reset = animate("opacity", [
  [0, 1],
  [5.45, 1],
  [5.65, 0],
  [5.75, 0],
  [6, 1],
]);

const svg = (id, label, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 240" role="img" aria-label="${label}"><defs><radialGradient id="${id}-bg" cx=".5" cy=".45" r=".75"><stop stop-color="#30327a"/><stop offset="1" stop-color="#0c0e2a"/></radialGradient><radialGradient id="${id}-floor"><stop stop-color="#5360bd"/><stop offset="1" stop-color="#282b6e"/></radialGradient></defs><rect width="480" height="240" fill="url(#${id}-bg)"/>${body}</svg>`;

// A round fighter with a visor, centered on 0,0. "look" shifts the eyes.
const fighter = (color, look = "3 0", extra = "") =>
  `<ellipse cy="9" rx="25" ry="23" fill="#050723" opacity=".6"/><circle r="24" fill="${color}" stroke="${ink}" stroke-width="3"/><circle cx="-3" cy="-5" r="17" fill="#fff" opacity=".22"/><rect x="-18" y="-11" width="36" height="19" rx="9.5" fill="#111735"/><g fill="#fff" transform="translate(${look})"><circle cx="-7" cy="-2" r="4.2"/><circle cx="7" cy="-2" r="4.2"/>${extra}</g>`;

// A tilted neon platform, centered on 0,0.
const platform = (id, rx, ry) =>
  `<ellipse cy="20" rx="${rx}" ry="${ry}" fill="#0a0b23" stroke="#6e61cd" stroke-width="3"/><ellipse rx="${rx}" ry="${ry}" fill="url(#${id}-floor)"/><ellipse rx="${rx * 0.4}" ry="${ry * 0.4}" fill="none" stroke="#c9ceff" stroke-opacity=".3" stroke-width="3"/><ellipse rx="${rx}" ry="${ry}" fill="none" stroke="${lime}" stroke-width="12" opacity=".2"/><ellipse rx="${rx}" ry="${ry}" fill="none" stroke="${lime}" stroke-width="4"/><ellipse rx="${rx - 10}" ry="${ry - 7}" fill="none" stroke="${lime}" stroke-width="3" stroke-dasharray="9 10" opacity=".6"><animate attributeName="stroke-dashoffset" from="0" to="-114" dur="6s" repeatCount="indefinite"/></ellipse>`;

const speed = (color, frames) =>
  `<g stroke="${color}" stroke-width="7" stroke-linecap="round" opacity=".75">${animate("opacity", frames)}<path d="M-34-13h-24M-36 1h-44M-34 15h-24"/></g>`;

const steer = svg(
  "ko-steer",
  "A thumb drags the stick to move a fighter on the TV, then taps Dash to charge",
  `<rect x="12" y="46" width="238" height="148" rx="24" fill="#171a45" stroke="#7d86dd" stroke-width="4"/>
<circle cx="82" cy="120" r="50" fill="#262a60" stroke="${pink}" stroke-width="4"/>
<path d="M82 78l7 9H75zM82 162l7-9H75zM40 120l9-7v14zM124 120l-9-7v14z" fill="#8f98ee"/>
<g transform="translate(106 120)">${transform("translate", [
    [0.4, "82 120"],
    [0.7, "97 97"],
    [1.9, "97 97"],
    [2.2, "66 142"],
    [3, "66 142"],
    [3.3, "106 120"],
    [4.5, "106 120"],
    [4.8, "82 120"],
  ])}<circle cy="4" r="22" fill="${ink}"/><circle r="22" fill="${pink}"/><circle r="13" fill="#fff" opacity=".85"/><circle r="28" fill="none" stroke="#fff" stroke-width="3" opacity=".6">${animate(
    "opacity",
    [
      [0.3, 0],
      [0.6, 0.6],
      [4.5, 0.6],
      [4.8, 0],
    ],
  )}</circle></g>
<circle cx="194" cy="127" r="42" fill="#070817"/>
<g>${transform("translate", [
    [3.55, "0 0"],
    [3.7, "0 5"],
    [5.3, "0 5"],
    [5.42, "0 0"],
  ])}<clipPath id="ko-steer-btn"><circle cx="194" cy="120" r="42"/></clipPath><circle cx="194" cy="120" r="42" fill="#3b407c"/><rect x="152" y="78" width="84" height="84" fill="${pink}" clip-path="url(#ko-steer-btn)">${animate(
    "y",
    [
      [3.7, 78],
      [3.78, 162],
      [5.3, 78],
    ],
    linear,
  )}</rect><text x="194" y="130" ${font} font-size="29" text-anchor="middle" fill="#fff" stroke="${ink}" stroke-width="5" stroke-linejoin="round" paint-order="stroke">DASH</text></g>
<circle cx="194" cy="120" r="50" fill="none" stroke="#fff" stroke-width="4" opacity=".7">${animate(
    "r",
    [
      [3.6, 38],
      [4.1, 60],
    ],
  )}${animate("opacity", [
    [3.55, 0],
    [3.65, 1],
    [4.1, 0],
  ])}</circle>
<path d="M346 196h44l9 18h-62z" fill="#454c9c"/><rect x="272" y="26" width="192" height="172" rx="14" fill="#0a0b23" stroke="#7d86dd" stroke-width="5"/>
<circle cx="368" cy="112" r="75" fill="url(#ko-steer-floor)" stroke="${lime}" stroke-width="4"/><circle cx="368" cy="112" r="68" fill="none" stroke="${lime}" stroke-width="2" stroke-dasharray="7 8" opacity=".6"/>
<g>${reset}
<path d="M394 88l4 13 12-7-5 13 13 5-13 5 5 13-12-7-4 13-4-13-12 7 5-13-13-5 13-5-5-13 12 7z" fill="#fff" opacity="0">${animate(
    "opacity",
    [
      [3.82, 0],
      [3.88, 1],
      [4.02, 1],
      [4.2, 0],
    ],
  )}</path>
<g transform="translate(415 112)">${transform("translate", [
    [3.85, "407 112"],
    [4.3, "422 112"],
    [5.7, "422 112"],
    [5.72, "407 112"],
  ])}<g transform="scale(.68)">${fighter(blue, "-3 0")}</g></g>
<g transform="translate(370 112)">${transform("translate", [
    [0.7, "325 126"],
    [1.95, "356 78"],
    [2.2, "356 78"],
    [3.05, "332 112"],
    [3.7, "332 112"],
    [3.9, "376 112"],
    [4.2, "382 112"],
    [5.7, "382 112"],
    [5.72, "325 126"],
  ])}<g transform="scale(.68)">${speed(pink, [
    [3.68, 0],
    [3.75, 0.85],
    [3.95, 0.85],
    [4.3, 0],
  ])}<g><path d="M39 0L27-8V8z" fill="#fff"/>${transform("rotate", [
    [0.5, -57],
    [2, -57],
    [2.2, -235],
    [3, -235],
    [3.25, -360],
    [5.7, -360],
    [5.72, -57],
  ])}</g>${fighter(
    pink,
    "3 0",
    transform("translate", [
      [0.5, "2 -2"],
      [2, "2 -2"],
      [2.2, "-2 3"],
      [3, "-2 3"],
      [3.25, "3 0"],
    ]),
  )}</g></g></g>`,
);

const rays = (color) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5;
    const at = (r) =>
      `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
    return `<path d="M${at(30)}L${at(i % 2 ? 44 : 54)}" stroke="${i % 2 ? "#fff" : color}"/>`;
  }).join("");

const bump = svg(
  "ko-bump",
  "The pink fighter dashes into the blue fighter and knocks them off the platform",
  `<g transform="translate(215 122)">${platform("ko-bump", 185, 82)}</g>
<g>${reset}
<g transform="translate(214 74)">${transform("translate", [
    [0, "214 74"],
    [1.5, "228 72"],
    [2.2, "206 74"],
    [4, "220 72"],
    [5.7, "214 74"],
  ])}<g transform="scale(.8)">${fighter(yellow, "3 3")}</g></g>
<g transform="translate(424 134)">${transform(
    "translate",
    [
      [1.85, "310 132"],
      [2.35, "436 132"],
      [3, "448 232"],
      [5.7, "448 232"],
      [5.72, "310 132"],
    ],
    ".2 .3 .7 .8",
  )}<g transform="rotate(24)">${transform(
    "rotate",
    [
      [1.85, 0],
      [2.35, 40],
      [3, 200],
      [5.7, 200],
      [5.72, 0],
    ],
    linear,
  )}<g>${transform("scale", [
    [2.35, 1],
    [3, 0.45],
    [5.7, 0.45],
    [5.72, 1],
  ])}${animate("opacity", [
    [2.75, 1],
    [3, 0],
    [5.7, 0],
    [5.72, 1],
  ])}${fighter(blue, "-3 0")}</g></g></g>
<g transform="translate(300 134)">${transform("translate", [
    [0, "100 132"],
    [1, "112 132"],
    [1.5, "88 132"],
    [1.85, "262 132"],
    [2.3, "290 132"],
    [3.1, "290 132"],
    [3.3, "290 112"],
    [3.5, "290 132"],
    [3.7, "290 118"],
    [3.9, "290 132"],
    [5.7, "290 132"],
    [5.72, "100 132"],
  ])}${speed(pink, [
    [1.5, 0],
    [1.6, 0.9],
    [1.95, 0.9],
    [2.3, 0],
  ])}<path d="M39 0L27-8V8z" fill="${pink}"/>${fighter(pink)}</g></g>
<g transform="translate(362 134)">${transform("translate", [[0, "288 132"]])}<g transform="scale(.7)">${transform(
    "scale",
    [
      [1.82, 0.5],
      [2.25, 1.4],
      [5, 0.5],
    ],
  )}<g stroke-width="8" stroke-linecap="round" opacity=".9">${animate(
    "opacity",
    [
      [1.8, 0],
      [1.86, 1],
      [2.1, 1],
      [2.3, 0],
    ],
  )}${rays(yellow)}</g></g></g>
<g transform="translate(404 62) rotate(-8)"><g>${transform("scale", [
    [2.55, 0.2],
    [2.8, 1.25],
    [3, 1],
    [5.4, 1],
    [5.6, 0.2],
  ])}${animate("opacity", [
    [2.55, 0],
    [2.65, 1],
    [5.4, 1],
    [5.6, 0],
  ])}<text y="20" ${font} font-size="62" text-anchor="middle" fill="${yellow}" stroke="${ink}" stroke-width="9" stroke-linejoin="round" paint-order="stroke">KO!</text></g></g>`,
);

// Each rival waits until the shrinking edge passes, then drops.
const drop = (color, x, still, look, at) =>
  `<g transform="translate(${still})">${transform(
    "translate",
    [
      [at, `${x} 122`],
      [at + 0.8, `${x + (x < 190 ? -14 : 14)} 228`],
      [5.7, `${x + (x < 190 ? -14 : 14)} 228`],
      [5.72, `${x} 122`],
    ],
    ".6 0 .9 .6",
  )}<g>${animate("opacity", [
    [at + 0.45, 1],
    [at + 0.8, 0],
    [5.7, 0],
    [5.72, 1],
  ])}<g transform="rotate(${x < 190 ? -24 : 24})">${transform("rotate", [
    [at, 0],
    [at + 0.8, x < 190 ? -80 : 80],
    [5.7, x < 190 ? -80 : 80],
    [5.72, 0],
  ])}${fighter(color, look)}</g></g></g>`;

const star = "M0-15l4.4 9.4 10.4 1.3-7.7 7 2 10.2L0 7.9l-9.1 5 2-10.2-7.7-7 10.4-1.3z";
const pip = (y, lit) =>
  `<g transform="translate(420 ${y})"><circle r="24" fill="#171a45" stroke="#7d86dd" stroke-width="4"/><g>${lit}<circle r="24" fill="${pink}" stroke="#fff" stroke-width="3"/><path d="${star}" transform="scale(1.1)" fill="#fff"/></g></g>`;

const confetti = [
  [-62, -58, lime],
  [-40, -82, blue],
  [-14, -92, yellow],
  [20, -90, pink],
  [46, -78, lime],
  [66, -54, yellow],
]
  .map(
    ([x, y, color], i) =>
      `<g transform="translate(${x} ${y})">${transform(
        "translate",
        [
          [4, "0 -10"],
          [4.5, `${x} ${y}`],
          [5.5, `${x * 1.15} ${y + 34}`],
          [5.8, "0 -10"],
        ],
        ".2 .6 .5 1",
      )}<rect x="-5" y="-4" width="10" height="8" rx="2" fill="${color}" transform="rotate(${i * 37})"/></g>`,
  )
  .join("");

const survive = svg(
  "ko-last",
  "The ring shrinks, two fighters drop off and the last one inside earns a third win",
  `<ellipse cx="190" cy="126" rx="165" ry="80" fill="none" stroke="#ff8a9f" stroke-width="3" stroke-dasharray="8 10" opacity=".65"/>
<g transform="translate(190 126)"><g transform="scale(.5)">${transform(
    "scale",
    [
      [0.8, 1],
      [3.8, 0.45],
      [5.45, 0.45],
      [6, 1],
    ],
    linear,
  )}${platform("ko-last", 165, 80)}</g></g>
<g fill="none" stroke="#ff8a9f" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${animate(
    "opacity",
    [
      [0.6, 0],
      [0.9, 1],
      [1.3, 0.3],
      [1.7, 1],
      [2.1, 0.3],
      [2.5, 1],
      [2.9, 0.3],
      [3.3, 1],
      [3.8, 0],
    ],
  )}<path d="M178 24l12 11 12-11M178 229l12-11 12 11"/></g>
<g>${reset}${drop(yellow, 72, "70 160", "3 0", 2.25)}${drop(blue, 280, "304 160", "-3 0", 3)}
<g transform="translate(190 122)">${transform("translate", [
    [0, "190 122"],
    [1, "180 128"],
    [2, "200 118"],
    [3, "186 126"],
    [3.8, "190 122"],
    [4.1, "190 108"],
    [4.35, "190 122"],
  ])}<g>${animate("opacity", [
    [4, 0],
    [4.1, 1],
    [5.4, 1],
    [5.7, 0],
  ])}${confetti}</g>${fighter(pink, "0 0")}<g transform="translate(0 -20)">${transform(
    "translate",
    [
      [3.9, "0 -70"],
      [4.35, "0 -20"],
      [5.7, "0 -20"],
      [5.72, "0 -70"],
    ],
    ".6 0 .9 .6",
  )}<path d="M-19 0l-4-23 13 10L0-29l10 16 13-10-4 23z" fill="${yellow}" stroke="${ink}" stroke-width="3" stroke-linejoin="round">${animate(
    "opacity",
    [
      [3.85, 0],
      [4.05, 1],
      [5.7, 1],
      [5.72, 0],
    ],
  )}</path></g></g></g>
<text x="420" y="40" ${font} font-size="28" text-anchor="middle" fill="#fff">WINS</text>
${pip(78, "")}${pip(136, "")}${pip(
    194,
    `${transform("scale", [
      [4.4, 0],
      [4.65, 1.3],
      [4.85, 1],
      [5.5, 1],
      [5.75, 0],
    ])}`,
  )}`,
);

export default [
  {
    title: "Steer with your thumb",
    text: "Drag the stick on your phone. Watch the TV to see where you’re going.",
    art: steer,
  },
  {
    title: "Dash into a rival",
    text: "Aim for someone near the edge and tap Dash. Give it a moment to recharge.",
    art: bump,
  },
  {
    title: "The ring keeps shrinking",
    text: "Last one in takes the round. First to 3 wins, or whoever leads after 7 rounds.",
    art: survive,
  },
];

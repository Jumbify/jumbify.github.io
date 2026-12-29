function slide(title, text, icon, color) {
  return {
    title, text,
    art: `<svg viewBox="0 0 480 240" role="img" aria-label="${title}">
      <rect x="12" y="16" width="456" height="208" rx="104" fill="#232055" stroke="${color}" stroke-width="6"/>
      <path d="M90 120H390" stroke="white" stroke-opacity=".3" stroke-width="6" stroke-dasharray="10 10"/>
      <text x="365" y="149" fill="#ffde43" text-anchor="middle" font-size="90">${icon}
        <animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;.36;.4;.84;1" dur="3s" repeatCount="indefinite"/>
      </text>
      <g>
        <animateTransform attributeName="transform" type="translate" values="92 120;168 120;365 120;92 120" keyTimes="0;.3;.4;1" dur="3s" repeatCount="indefinite"/>
        <circle r="44" fill="${color}" stroke="#100e33" stroke-width="6"/>
        <rect x="-33" y="-19" width="66" height="34" rx="17" fill="#100e33"/>
        <path stroke="white" stroke-width="9" stroke-linecap="round" d="M-9-7v10M15-7v10"/>
      </g></svg>`,
  };
}
export default [
  slide("Find your bot", "Drag or use arrows. Tap the action button or press Space. Some games only need taps.", "➜", "#4bdcff"),
  slide("Watch the goal", "Grab stars in game one. Read the new goal during each countdown.", "★", "#ff5979"),
  slide("Win the cup", "Top three earn 3, 2 and 1 points. Double points in the finale! Most points wins.", "♛", "#a5ff54"),
];

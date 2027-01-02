function slide(title, text, left, right, stamp) {
  return { title, text, art: `<svg viewBox="0 0 480 240" role="img" aria-label="${left} and ${right}. ${stamp}">
    <rect width="480" height="240" rx="4" fill="#101938"/>
    <g font-family="system-ui" font-weight="900" text-anchor="middle">
    ${[left,right].map((label,i) => `<g transform="translate(${30+i*222} 25)">
      <animateTransform attributeName="transform" type="translate" values="${30+i*222} -180;${30+i*222} 25;${30+i*222} 25" keyTimes="0;0.18;1" dur="6s" repeatCount="indefinite"/>
      <rect width="198" height="148" rx="2" fill="#fff5d9"/>
      <rect width="198" height="24" rx="6" fill="#ffcb45"/>
      <path stroke="#101938" stroke-width="5" d="M78 12h42"/>
      <text x="99" y="75" font-size="25" fill="#101938">${label}</text>
      <path stroke="#bdb8a7" stroke-width="5" d="M35 99h128m-128 17h95"/></g>`).join("")}
    <g transform="rotate(-5 240 175)">
      <animate attributeName="opacity" values="0;0;1;1" keyTimes="0;.35;.4;1" dur="6s" repeatCount="indefinite"/>
      <rect x="85" y="145" width="310" height="62" rx="6" fill="#ff5446"/>
      <text x="240" y="186" font-size="29" fill="#fff7db" stroke="#101938" stroke-width="4" paint-order="stroke">${stamp}</text>
    </g></g></svg>` };
}
export default [
  slide("Read your private role", "Employees need 5 Trust or the Mole dismissed. Infiltrators need 6 Takeovers.", "Employees", "Infiltrators", "TRUST vs COUP"),
  slide("Elect a Director", "After 3 Takeovers, electing the Mole as Director wins it for Infiltrators.", "Chair", "Director", "APPROVED 4–1"),
  slide("Discard in secret", "Chair discards 1 of 3. Director discards 1 of 2. The last card passes.", "Trust", "Takeover", "NO SIGNALS"),
];

function slide(title, text, left, right, stamp) {
  return { title, text, art: `<svg viewBox="0 0 480 240" role="img" aria-label="${left} and ${right}. ${stamp}">
    <rect width="480" height="240" rx="22" fill="#102b39"/>
    <g font-family="system-ui" font-weight="900" text-anchor="middle">
    ${[left,right].map((label,i) => `<g transform="translate(${30+i*222} 25)">
      <animateTransform attributeName="transform" type="translate" values="${30+i*222} -180;${30+i*222} 25;${30+i*222} 25" keyTimes="0;0.18;1" dur="6s" repeatCount="indefinite"/>
      <rect width="198" height="148" rx="10" fill="#fff5d9"/>
      <rect width="198" height="24" rx="6" fill="#8be6c5"/>
      <path stroke="#102b39" stroke-width="5" d="M78 12h42"/>
      <text x="99" y="75" font-size="25" fill="#102b39">${label}</text>
      <path stroke="#bdb8a7" stroke-width="5" d="M35 99h128m-128 17h95"/></g>`).join("")}
    <g transform="rotate(-5 240 175)">
      <animate attributeName="opacity" values="0;0;1;1" keyTimes="0;.35;.4;1" dur="6s" repeatCount="indefinite"/>
      <rect x="85" y="145" width="310" height="62" rx="6" fill="#ff8066"/>
      <text x="240" y="186" font-size="29" fill="#102b39">${stamp}</text>
    </g></g></svg>` };
}
export default [
  slide("Read your private role", "Race to 4 points. Infiltrators also win if the Mole directs 2 Takeovers.", "Employees", "Infiltrators", "TRUST vs COUP"),
  slide("Elect a Director", "The Chair nominates. A majority must approve. Two failures give a Takeover.", "Chair", "Director", "APPROVED 4–1"),
  slide("Sign in secret", "One Divert gives a Takeover. Vote to audit a split for Trust. Only 2 audits!", "Invest", "Divert", "AUDITED · TRUST"),
];

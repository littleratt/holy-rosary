// beads.js: SVG drawings of the rosary. The whole rosary (wide screens) shows every bead prayed so
// far; the strip (narrow screens) shows the current section, like the e-ink app's bead strip.
import { ORDER } from "./rosary.js";

const NS = "http://www.w3.org/2000/svg";
const CX = 150, CY = 150, R = 118;

function cross(x, y, s, cls) {
  const b = s / 5;
  return `<g class="${cls}" data-bead="cross"><rect class="hit" x="${x - s / 2}" y="${y - s / 2}" width="${s}" height="${s * 1.2}" />`
    + `<path class="shape" d="M${x - b / 2} ${y - s / 2}h${b}v${s * 0.3}h${s * 0.32}v${b}h${-s * 0.32}v${s * 0.86}h${-b}`
    + `v${-s * 0.86}h${-s * 0.32}v${-b}h${s * 0.32}z" /></g>`;
}

// Positions of every bead: the loop (medal at the bottom, decades going up the left side and
// round), then the pendant below the medal.
function layout() {
  const pos = {};
  const loop = ["medal"];
  for (let d = 1; d <= 5; d++) {
    if (d > 1) loop.push("L" + d);
    for (let i = 1; i <= 10; i++) loop.push(`d${d}h${i}`);
  }
  loop.forEach((b, k) => {
    const a = Math.PI / 2 + (k * 2 * Math.PI) / loop.length;
    pos[b] = { x: CX + R * Math.cos(a), y: CY + R * Math.sin(a) };
  });
  const py = CY + R;
  pos.L1 = { x: CX, y: py + 28 };
  pos.p4 = { x: CX, y: py + 50 };
  pos.p3 = { x: CX, y: py + 67 };
  pos.p2 = { x: CX, y: py + 84 };
  pos.p1 = { x: CX, y: py + 108 };
  pos.cross = { x: CX, y: py + 146 };
  return { pos, loop };
}
const L = layout();

export function rosarySVG(label) {
  const { pos, loop } = L;
  const parts = [`<svg xmlns="${NS}" class="rosary" viewBox="0 0 300 ${CY + R + 172}" role="group" aria-label="${label}">`];
  parts.push(`<circle class="chain" cx="${CX}" cy="${CY}" r="${R}" />`);
  parts.push(`<line class="chain" x1="${CX}" y1="${CY + R}" x2="${CX}" y2="${pos.cross.y - 16}" />`);
  for (const b of [...loop.slice(1), "L1", "p4", "p3", "p2", "p1"]) {
    const large = b[0] === "L" || b === "p1";
    const { x, y } = pos[b];
    parts.push(`<g class="bead ${large ? "large" : "small"}" data-bead="${b}"><circle class="hit" cx="${x}" cy="${y}" r="10" />`
      + `<circle class="shape" cx="${x}" cy="${y}" r="${large ? 7.5 : 5}" /></g>`);
  }
  const m = pos.medal;
  parts.push(`<g class="bead medal" data-bead="medal"><circle class="hit" cx="${m.x}" cy="${m.y}" r="14" />`
    + `<path class="shape" d="M${m.x} ${m.y - 12}l9 12-9 12-9-12z" /></g>`);
  parts.push(cross(pos.cross.x, pos.cross.y, 30, "bead cross"));
  parts.push("</svg>");
  return parts.join("");
}

// Mark prayed beads and the current one.
export function updateRosary(svg, step) {
  if (!svg) return;
  const filled = new Set(ORDER.slice(0, step.filled));
  svg.querySelectorAll("[data-bead]").forEach((g) => {
    const b = g.dataset.bead;
    g.classList.toggle("done", filled.has(b) || b === step.bead);
    g.classList.toggle("current", b === step.bead);
  });
}

// The section strip: step.beads with step.pos (current) and step.done (prayed so far).
export function stripSVG(step) {
  const n = step.beads.length;
  const gap = 26, w = gap * n, h = 36, cy = h / 2;
  const out = [`<svg xmlns="${NS}" class="strip" viewBox="0 0 ${w} ${h}" aria-hidden="true">`,
    `<line class="chain" x1="${gap / 2}" y1="${cy}" x2="${w - gap / 2}" y2="${cy}" />`];
  step.beads.forEach((kind, i) => {
    const x = gap / 2 + i * gap;
    const on = i + 1 <= step.done || i + 1 === step.pos;
    const cls = `bead ${kind}${on ? " done" : ""}${i + 1 === step.pos ? " current" : ""}`;
    if (kind === "cross") out.push(cross(x, cy - 2, 22, cls));
    else if (kind === "medal") out.push(`<g class="${cls}"><path class="shape" d="M${x} ${cy - 10}l8 10-8 10-8-10z" /></g>`);
    else out.push(`<g class="${cls}"><circle class="shape" cx="${x}" cy="${cy}" r="${kind === "large" ? 8 : 5.5}" /></g>`);
  });
  out.push("</svg>");
  return out.join("");
}

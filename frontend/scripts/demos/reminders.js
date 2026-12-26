// RemindrAI's repositories are private, so its film shows no recording: it
// draws, from the published design alone, what somebody who uses it lives through.

const SAYS = {
  en: {
    before: "Remind me ",
    when: "tomorrow at 9",
    between: " to ",
    what: "submit my assignment",
    whenLabel: "when",
    whatLabel: "what",
    clock: "tomorrow, 09:00",
    sent: "sent",
    failed: "no answer",
    waits: "tries again",
    skipped: "sent once, left alone",
  },
  it: {
    before: "Ricordami ",
    when: "domani alle 9",
    between: " di ",
    what: "consegnare la relazione",
    whenLabel: "quando",
    whatLabel: "che cosa",
    clock: "domani, 09:00",
    sent: "inviato",
    failed: "non risponde",
    waits: "riprova",
    skipped: "già inviato, non si ripete",
  },
};
const CHANNELS = ["Email", "WhatsApp", "Telegram", "Discord"];
const LATE = 1;

export function reminders({ c, write, measure, wrap, round, part, out, both, mix, icons, PANE, colours }, { t, words, shots, index }) {
  const { TEXT, SOFT, CORAL, VIVID, ON, LINE } = colours;
  const says = SAYS[words.locale];
  const since = (i) => t - shots[i].start;
  const sentence = says.before + says.when + says.between + says.what + ".";
  c.fillStyle = "#181215";
  c.fillRect(PANE.x, PANE.y, PANE.w, PANE.h);

  const tick = (x, y, size, colour) => {
    c.beginPath();
    c.moveTo(x, y + size * 0.52);
    c.lineTo(x + size * 0.36, y + size * 0.86);
    c.lineTo(x + size, y + size * 0.12);
    c.lineWidth = size * 0.17;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = colour;
    c.stroke();
    c.lineCap = "butt";
  };

  if (index < 2) {
    const typed = Math.floor(part(since(0), 0.35, 2.3) * sentence.length);
    const flown = both(part(since(0), 3.0, 0.7));
    const size = 84;
    const lines = wrap(sentence, size, 650, 1300);
    const wide = Math.max(...lines.map((line) => measure(line, size, 650))) + 110;
    const tall = lines.length * 104 + 70;
    // The box it is typed in, and the message it becomes.
    const x = PANE.x + 70;
    const y = mix(PANE.y + PANE.h - tall - 70, PANE.y + 130, flown);
    round(x, y, mix(PANE.w - 140, wide, flown), tall, 34);
    if (flown) {
      c.globalAlpha = flown;
      c.fillStyle = CORAL;
      c.fill();
      c.globalAlpha = 1;
    }
    c.lineWidth = 4;
    c.strokeStyle = flown ? CORAL : "rgb(248 237 241 / 0.45)";
    c.stroke();
    let left = typed;
    let from = 0;
    const k = index === 1 ? out(part(since(1), 0.1, 0.5)) : 0;
    lines.forEach((line, i) => {
      const ty = y + 35 + i * 104 + 76;
      if (k) {
        // The two things it needs are marked where they were said.
        for (const phrase of [says.when, says.what]) {
          const start = sentence.indexOf(phrase);
          const a = Math.max(start, from);
          const b = Math.min(start + phrase.length, from + line.length);
          if (a >= b) continue;
          const px = x + 55 + measure(sentence.slice(from, a), size, 650);
          round(px - 8, ty - 74, (measure(sentence.slice(a, b), size, 650) + 16) * k, 98, 12);
          c.fillStyle = ON;
          c.globalAlpha = 0.2;
          c.fill();
          c.globalAlpha = 1;
        }
      }
      const text = line.slice(0, Math.max(0, left));
      const width = write(text, x + 55, ty, size, 650, flown > 0.5 ? ON : TEXT);
      if (index === 0 && !flown && left >= 0 && left <= line.length && (i === lines.length - 1 || left < line.length)) {
        round(x + 55 + width + 8, ty - 68, 12, 84, 5);
        c.fillStyle = VIVID;
        c.fill();
      }
      left -= line.length + 1;
      from += line.length + 1;
    });
    if (index === 1) {
      const cards = [
        [says.whatLabel, says.what, 0.7],
        [says.whenLabel, says.clock, 1.2],
      ];
      const gap = 40;
      const width = (PANE.w - 140 - gap) / 2;
      const fitted = Math.min(...cards.map(([, value]) => Math.min(82, (82 * (width - 200)) / measure(value, 82, 800))));
      cards.forEach(([label, value, start], i) => {
        const a = out(part(since(1), start, 0.6));
        if (!a) return;
        const cx = x + i * (width + gap);
        const cy = PANE.y + PANE.h - 330 + (1 - a) * 90;
        c.globalAlpha = a;
        round(cx, cy, width, 250, 28);
        c.fillStyle = "#241a1f";
        c.fill();
        c.lineWidth = 3;
        c.strokeStyle = LINE;
        c.stroke();
        write(label, cx + 44, cy + 86, 52, 600, SOFT);
        write(value, cx + 44, cy + 186, fitted, 800, TEXT);
        const done = part(since(1), start + 0.7, 0.3);
        if (done) tick(cx + width - 116, cy + 128, 62 * out(done), VIVID);
        c.globalAlpha = 1;
      });
    }
    return;
  }

  // The clock goes round to nine; then every app is written to.
  const night = both(part(since(2), 0.15, 1.7));
  const hour = mix(22, 33, night);
  const cx = PANE.x + 350;
  const cy = PANE.y + 350;
  const r = 230;
  const struck = part(since(2), 1.85, 0.5);
  c.beginPath();
  c.arc(cx, cy, r + (struck > 0 && struck < 1 ? Math.sin(struck * Math.PI) * 14 : 0), 0, Math.PI * 2);
  c.fillStyle = "#241a1f";
  c.fill();
  c.lineWidth = 12;
  c.strokeStyle = night >= 1 ? CORAL : "rgb(248 237 241 / 0.45)";
  c.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    round(cx + Math.sin(a) * (r - 40) - 7, cy - Math.cos(a) * (r - 40) - 7, 14, 14, 4);
    c.fillStyle = SOFT;
    c.fill();
  }
  const hand = (turn, long, width, colour) => {
    c.save();
    c.translate(cx, cy);
    c.rotate(turn * Math.PI * 2);
    round(-width / 2, -long, width, long + 22, width / 2);
    c.fillStyle = colour;
    c.fill();
    c.restore();
  };
  hand(hour / 12, 118, 22, TEXT);
  hand(hour, 172, 14, VIVID);
  write(says.clock, cx, PANE.y + PANE.h - 118, 76, 800, TEXT, "center");

  const left = PANE.x + 720;
  const width = PANE.w - 720 - 60;
  const tall = 158;
  CHANNELS.forEach((name, i) => {
    const y = PANE.y + 62 + i * (tall + 16);
    const come = out(part(since(2), 0.25 + i * 0.1, 0.5));
    const go = 2.1 + i * 0.16;
    const flight = part(since(2), go, 0.55);
    const landed = flight >= 1;
    const late = i === LATE;
    const again = index === 3 ? part(since(3), 0.6, 1.9) : 0;
    const second = index === 3 ? part(since(3), 2.6, 0.55) : 0;
    const good = landed && (!late || second >= 1);
    const quiet = index === 3 && !late ? out(part(since(3), 0.1, 0.5)) : 0;
    c.globalAlpha = come * mix(1, 0.5, quiet);
    const x = left + (1 - come) * 80;
    const shake = late && landed && index === 2 ? Math.sin(part(since(2), go + 0.55, 0.45) * Math.PI * 6) * 12 * (1 - part(since(2), go + 0.55, 0.45)) : 0;
    round(x + shake, y, width, tall, 26);
    c.fillStyle = good ? "#3a1a26" : "#241a1f";
    c.fill();
    c.lineWidth = late && index === 3 ? 6 : 3;
    c.strokeStyle = late && index === 3 ? VIVID : LINE;
    c.stroke();
    if (late && again && again < 1) {
      c.save();
      c.clip();
      c.fillStyle = "rgb(255 111 77 / 0.28)";
      c.fillRect(x, y, width * again, tall);
      c.restore();
    }
    const icon = icons[name];
    c.save();
    c.translate(x + shake + 44, y + tall / 2 - 38);
    c.scale(76 / Math.max(icon.width, icon.height), 76 / Math.max(icon.width, icon.height));
    c.fillStyle = good ? CORAL : TEXT;
    c.fill(new Path2D(icon.path));
    c.restore();
    write(name, x + shake + 156, y + tall / 2 + (landed ? -4 : 22), 64, 750, TEXT);
    if (landed) {
      const status = good ? (quiet > 0.5 ? says.skipped : says.sent) : again > 0 ? says.waits : says.failed;
      write(status, x + shake + 158, y + tall / 2 + 54, 46, 600, SOFT);
      const mark = x + shake + width - 112;
      if (good) tick(mark, y + tall / 2 - 32, 62, VIVID);
      else if (!again) {
        c.beginPath();
        c.moveTo(mark + 6, y + tall / 2 - 26);
        c.lineTo(mark + 56, y + tall / 2 + 26);
        c.moveTo(mark + 56, y + tall / 2 - 26);
        c.lineTo(mark + 6, y + tall / 2 + 26);
        c.lineWidth = 11;
        c.lineCap = "round";
        c.strokeStyle = SOFT;
        c.stroke();
        c.lineCap = "butt";
      }
    }
    c.globalAlpha = 1;
    // The message on its way.
    const fly = late && index === 3 ? second : flight;
    if (fly > 0 && fly < 1) {
      const q = both(fly);
      round(mix(cx + r, left, q) - 26, mix(cy, y + tall / 2, q) - 18, 52, 36, 8);
      c.fillStyle = VIVID;
      c.fill();
    }
  });
}

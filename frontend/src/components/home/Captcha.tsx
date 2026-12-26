import Stage from "@/components/home/Stage";
import { useContent } from "@/useContent.ts";

// 24 squares across and four down. The traffic light is in four of them for
// certain. Its pole stands in two more, and nobody has ever been told whether a
// pole counts. Only these six are more than lines in the drawing: each square that
// can be chosen costs a phone something in every picture.
const LINES = [...Array.from({ length: 25 }, (_, i) => `M${i * 100 - 700} 0v400`), ...Array.from({ length: 5 }, (_, i) => `M-700 ${i * 100}h2400`)].join("");

export default function Captcha() {
  const { line, ask, what, steps, fail } = useContent().words.captcha;
  return (
    <Stage name="captcha" line={line} turns>
      <div className="captcha" aria-hidden="true">
        <p>
          {ask} <b>{what}</b>
        </p>
        <div className="captcha__street">
          <div className="captcha__grid">
            <svg viewBox="-700 0 2400 400">
              <path
                className="captcha__far"
                d="M-700 290V120h60v60h80V80h70v60h60V90h90v90h60v-60h70v-10h110v180zM1100 290V110h80V70h50v90h70v-50h90v80h60V80h70v60h80v-30h100v180zM-100 290V60h50v50h50v10h90v-50h70v90h50V95h85v65h45v-90h70v220zM600 290V150h60v-80h90v60h40v-40h80v90h50v-70h80v-30h100v210z"
              />
              <path
                className="captcha__near"
                d="M-700 290v-70h120v-40h90v60h150v-50h80v30h160v70zM1100 290v-60h90v-40h130v50h100v-30h120v40h160v40zM-100 290v-100h100v30h120v-36h90v56h110v50zM640 290v-60h100v-30h70v40h190v-54h100v104z"
              />
              <path className="captcha__road" d="M-700 290h2400v110H-700z" />
              <path
                className="captcha__lines"
                d="M-670 345h80M-540 345h80M-410 345h80M-280 345h80M-150 345h80M1150 345h80M1280 345h80M1410 345h80M1540 345h80M20 345h80M150 345h80M280 345h80M640 345h80M770 345h80M900 345h80M1030 345h80"
              />
              <path className="captcha__crossing" d="M405 390l14-84h16l-8 84zM457 390l5-84h16l1 84zM561 390l-3-84h16l10 84zM613 390l-12-84h16l19 84z" />
              <path className="captcha__pole" d="M514 180h24v212h-24z" />
              <path className="captcha__box" d="M480 14h92q16 0 16 16v146q0 16-16 16h-92q-16 0-16-16V30q0-16 16-16z" />
              <circle className="captcha__lamp" cx="526" cy="50" r="22" />
              <circle className="captcha__lamp" cx="526" cy="103" r="22" />
              <circle className="captcha__lamp" cx="526" cy="156" r="22" />
              {/* A bus and a car, which are other questions. */}
              <path className="captcha__glass" d="M-440 322v-46l36-8 24-36h88l30 36 34 8v46z" />
              <path className="captcha__far" d="M-390 268l16-26h34v26zM-330 268v-26h32l22 26z" />
              <circle className="captcha__wheel" cx="-396" cy="322" r="18" />
              <circle className="captcha__wheel" cx="-274" cy="322" r="18" />
              <path className="captcha__bus" d="M700 208q0-14 14-14h206q14 0 14 14v112H700z" />
              <path className="captcha__glass" d="M714 210h44v42h-44zM768 210h44v42h-44zM822 210h44v42h-44zM876 210h44v42h-44z" />
              <circle className="captcha__wheel" cx="750" cy="322" r="20" />
              <circle className="captcha__wheel" cx="884" cy="322" r="20" />
              <path className="captcha__squares" d={LINES} />
            </svg>
            <i className="is-sure" />
            <i className="is-sure" />
            <i className="is-sure" />
            <i className="is-sure" />
            <i className="is-pole" />
            <i className="is-pole" />
          </div>
        </div>
      </div>
      <ol className="steps steps--across">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="aside">{fail}</p>
    </Stage>
  );
}

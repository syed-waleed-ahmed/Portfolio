import { useEffect, useRef } from "react";
import type { IconType } from "react-icons";
import { LuBriefcase, LuLayers, LuMail, LuUser } from "react-icons/lu";
import { later } from "@/later.ts";
import { homePath, inOtherLanguage, pathFor, type Route } from "@/routes.ts";
import { useContent } from "@/useContent.ts";

const ICONS: Record<string, IconType> = { experience: LuBriefcase, work: LuLayers, about: LuUser, contact: LuMail };

// The way round the site: panes of glass at the foot of the window, where a
// thumb reaches them. One holds every section by name, in the page's order,
// with a lens on the section being read, which on a case study is the work
// (lens.ts). The other holds what the visitor sets: a small world to turn from day to night
// (turn.ts), and the page in the other language.
//
// The links are plain links and work without the script. Both choices are kept,
// and public/before.js reads them on the next visit.
export default function Dock({ route }: { route: Route }) {
  const { sections, words } = useContent();
  const bar = useRef<HTMLElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  const world = useRef<SVGSVGElement>(null);
  const early = useRef(false); // the switch, pressed before there was anything to press
  const onHome = route.kind === "home";
  const home = homePath(route.locale);
  const other = inOtherLanguage(route);
  const remember = () => {
    try {
      localStorage.setItem("lang", other.locale);
    } catch {
      // Storage is off: the link still leads to the page.
    }
  };

  useEffect(
    () =>
      later(async () => {
        const { glaze } = await import("@/components/ui/glass.ts");
        return () => glaze([bar.current!, bar.current!.nextElementSibling as HTMLElement]);
      }), // without it the glass is only frosted
    []
  );
  useEffect(
    () =>
      later(async () => {
        const { turn } = await import("@/components/layout/turn.ts");
        return () => turn(world.current!, early.current);
      }), // without it the page keeps the colours it opened in
    []
  );
  useEffect(
    () =>
      later(async () => {
        const { follow } = await import("@/components/layout/lens.ts");
        return () => follow(bar.current!, lens.current!, route.kind);
      }),
    [route]
  );

  return (
    <header className="dock">
      <nav ref={bar} className="dock__bar glass" aria-label={words.nav}>
        <span ref={lens} className="dock__lens" aria-hidden="true" />
        {sections.map(({ id, label }) => {
          const Icon = ICONS[id]!;
          return (
            <a key={id} href={onHome ? `#${id}` : `${home}#${id}`}>
              <Icon className="dock__icon" aria-hidden="true" />
              <span className="dock__name">{label}</span>
            </a>
          );
        })}
      </nav>
      <div className="dock__own glass">
        <button type="button" aria-label={words.theme} title={words.theme} onClick={() => (early.current = true)}>
          <svg ref={world} className="dock__world" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.75" />
            <path d="M3 12a9 9 0 0 1 18 0c-1.5 1.8-3 1.8-4.5 0s-3-1.8-4.5 0-3 1.8-4.5 0-3-1.8-4.5 0Z" fill="currentColor" />
          </svg>
        </button>
        <a
          href={pathFor(other)}
          hrefLang={other.locale}
          lang={other.locale}
          aria-label={`${other.locale.toUpperCase()}, ${words.switchTo}`}
          title={words.switchTo}
          onClick={remember}
        >
          {other.locale.toUpperCase()}
        </a>
      </div>
    </header>
  );
}

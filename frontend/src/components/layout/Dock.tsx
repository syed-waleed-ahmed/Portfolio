import { useEffect, useRef } from "react";
import type { IconType } from "react-icons";
import { LuArrowLeft, LuArrowRight, LuArrowUp, LuBriefcase, LuChartColumn, LuCog, LuHouse, LuLayers, LuMail, LuPlay, LuUser } from "react-icons/lu";
import Onward from "@/components/layout/Onward";
import { whenMoved } from "@/components/ui/moved.ts";
import { later, lessMotion } from "@/later.ts";
import { caseStudyPath, homePath, inOtherLanguage, pathFor, type Route } from "@/routes.ts";
import { useContent } from "@/useContent.ts";

const AWAY = 0.5; // windows down the page, where the way back to its top appears

const ICONS: Record<string, IconType> = { experience: LuBriefcase, work: LuLayers, about: LuUser, contact: LuMail };

interface Way {
  href: string;
  name: string;
  // What the name goes on with for a screen reader and a pointer that waits: in
  // the bar it would be longer than all the others together.
  more?: string;
  rel?: "prev" | "next";
  Icon: IconType;
}

// The way round the site, all of it and nowhere else on a page: panes of glass at
// the foot of the window, where a thumb reaches them. One holds the parts of the
// page in their order, by name at the top of the page and under a pointer, by icon
// while it is read (fold.ts) and on a phone, and with a lens on the one being read
// (lens.ts). On a case study they are the parts of that project and, side by side,
// the ways to the project before and the one after. The projects stand in a row
// with two ends: none is before the first, and none after the last. The other pane
// holds what the visitor sets: a small world to turn from day to night (turn.ts),
// and the page in the other language, with a light that goes with the pointer
// (near.ts). Away from the home page the way back there has a pane of its own
// before the bar. The last two come and go: the way back to the top of the page,
// once the reader has left it, and the way into the project that is being read
// (Onward.tsx).
//
// The links are plain links and work without the script. Both choices are kept,
// and public/before.js reads them on the next visit.
export default function Dock({ route }: { route: Route }) {
  const { projects, sections, words } = useContent();
  const up = useRef<HTMLAnchorElement>(null);
  const bar = useRef<HTMLElement>(null);
  const lens = useRef<HTMLSpanElement>(null);
  const world = useRef<SVGSVGElement>(null);
  const early = useRef(false); // the switch, pressed before there was anything to press
  const home = homePath(route.locale);
  const other = inOtherLanguage(route);
  const ways = (): Way[] => {
    if (route.kind === "home") return sections.map(({ id, label }) => ({ href: `#${id}`, name: label, Icon: ICONS[id]! }));
    if (route.kind === "not-found") return sections.map(({ id, label }) => ({ href: `${home}#${id}`, name: label, Icon: ICONS[id]! }));
    const { before, demo, how, results, next } = words.ways;
    const at = projects.findIndex(({ slug }) => slug === route.project.slug);
    const project = (nth: number, name: string, rel: "prev" | "next", Icon: IconType): Way[] => {
      const other = projects[nth];
      return other ? [{ href: caseStudyPath(other.slug, route.locale), name, more: `: ${other.title}`, rel, Icon }] : [];
    };
    return [
      { href: "#demo", name: demo, Icon: LuPlay },
      { href: "#how", name: how, Icon: LuCog },
      { href: "#results", name: results, Icon: LuChartColumn },
      ...project(at - 1, before, "prev", LuArrowLeft),
      ...project(at + 1, next, "next", LuArrowRight),
    ];
  };
  const remember = () => {
    try {
      localStorage.setItem("lang", other.locale);
    } catch {
      // Storage is off: the link still leads to the page.
    }
  };

  useEffect(
    () =>
      whenMoved(() => {
        const away = scrollY > innerHeight * AWAY;
        if (away === up.current!.hasAttribute("data-away")) return;
        return () => {
          up.current!.toggleAttribute("data-away", away);
          up.current!.toggleAttribute("data-left", !away);
        };
      }),
    []
  );
  useEffect(
    () =>
      later(async () => {
        const { glaze } = await import("@/components/ui/glass.ts");
        return () => glaze([...bar.current!.parentElement!.children] as HTMLElement[]);
      }), // without it the glass is only frosted
    []
  );
  useEffect(
    () =>
      later(async () => {
        const [{ near }, { fold, sides }] = await Promise.all([import("@/components/layout/near.ts"), import("@/components/layout/fold.ts")]);
        return () => {
          const dock = bar.current!.parentElement!;
          if (lessMotion()) return sides(dock, (left, right) => (dock.style.translate = `${(left - right) / 2}px`));
          const stops = [near, fold].map((start) => start(dock));
          return () => stops.forEach((stop) => stop());
        };
      }),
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
        return () => follow(bar.current!, lens.current!);
      }),
    []
  );

  return (
    <header className="dock">
      <a ref={up} className="dock__up glass" href="#top" aria-label={words.up} title={words.up}>
        <LuArrowUp aria-hidden="true" />
      </a>
      {route.kind !== "home" && (
        <a className="dock__home glass" href={home} aria-label={words.ways.home} title={words.ways.home}>
          <LuHouse aria-hidden="true" />
        </a>
      )}
      <nav ref={bar} className="dock__bar glass" aria-label={words.nav}>
        <span ref={lens} className="dock__lens" aria-hidden="true" />
        {ways().map(({ href, name, more, rel, Icon }) => (
          <a key={href} href={href} rel={rel} aria-label={more && name + more} title={more && name + more}>
            <Icon className="dock__icon" aria-hidden="true" />
            <span className="dock__name">{name}</span>
          </a>
        ))}
      </nav>
      <div className="dock__own glass">
        <span className="dock__light" aria-hidden="true" />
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
          onAuxClick={({ button }) => button === 1 && remember()}
        >
          <span>{other.locale.toUpperCase()}</span>
        </a>
      </div>
      {route.kind === "home" && <Onward />}
    </header>
  );
}

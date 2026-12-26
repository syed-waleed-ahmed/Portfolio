// Cloudflare Turnstile in the contact form: the widget earns a token that the
// API checks before it sends anything (worker/turnstile.ts). Its script comes
// from Cloudflare, so it is fetched only once the form is near the screen, and
// a visit that never comes close loads nothing from there.
import { useEffect, useRef, type RefObject } from "react";
import { SITE } from "@/content/site.ts";
import { TURNSTILE_ACTION, TURNSTILE_SITE_KEY, TURNSTILE_TEST_SITE_KEY } from "@/shared/contact.ts";

const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

// Far enough ahead that the check is done before a visitor reaches the form.
const NEAR = "400px";
// How long a send waits for a check still running before it gives up.
const WAIT_MS = 8000;
// The widget is as wide as the form, but never narrower than this; a narrower
// form gets the compact one.
const LEAST_WIDTH = 300;

interface Turnstile {
  render(container: HTMLElement, options: Record<string, unknown>): string | undefined;
  reset(widget: string): void;
  remove(widget: string): void;
}

type WithTurnstile = Window & { turnstile?: Turnstile };

export type Check = { token: string } | { problem: "interaction" | "pending" | "unavailable" };

let loading: Promise<Turnstile> | undefined;

// The form is in the colours a page starts in: the visitor's choice, or their
// system's.
function colours() {
  try {
    return localStorage.getItem("theme") ?? "auto";
  } catch {
    return "auto";
  }
}

// Once per page, however often the form mounts.
function loadTurnstile(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT;
    script.async = true;
    script.addEventListener("load", () => {
      const turnstile = (window as WithTurnstile).turnstile;
      if (turnstile) resolve(turnstile);
      else reject(new Error("Turnstile did not start"));
    });
    // Blocked by an extension or a network: the form says so and offers email.
    script.addEventListener("error", reject);
    document.head.append(script);
  }).catch((error: unknown) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

export function useTurnstile(form: RefObject<HTMLFormElement | null>, slot: RefObject<HTMLDivElement | null>) {
  const widget = useRef({
    id: "",
    token: "",
    // Cloudflare wants the visitor to tick the box before it issues a token.
    interactive: false,
    failed: false,
    start: () => {},
    // Sends waiting for the widget to report anything.
    waiting: new Set<() => void>(),
  });

  useEffect(() => {
    const state = widget.current;
    const changed = () => state.waiting.forEach((wake) => wake());
    let started = false;
    let gone = false;

    state.start = () => {
      if (started) return;
      started = true;
      state.failed = false;
      observer?.disconnect();
      loadTurnstile().then(
        (turnstile) => {
          const target = slot.current;
          if (gone || !target) return;
          // The production key works only on the site's own address; anywhere
          // else Cloudflare's test key stands in, which the API accepts only
          // on a local run.
          const sitekey = window.location.origin === SITE.url ? TURNSTILE_SITE_KEY : TURNSTILE_TEST_SITE_KEY;
          state.id =
            turnstile.render(target, {
              sitekey,
              action: TURNSTILE_ACTION,
              theme: colours(),
              // Seen only by a visitor it has something to ask.
              appearance: "interaction-only",
              size: (target.parentElement?.clientWidth ?? 0) < LEAST_WIDTH ? "compact" : "flexible",
              // The form puts the token in the JSON it sends.
              "response-field": false,
              callback: (token: string) => {
                Object.assign(state, { token, interactive: false, failed: false });
                changed();
              },
              "expired-callback": () => {
                state.token = "";
              },
              "before-interactive-callback": () => {
                state.interactive = true;
                target.dataset.asks = "";
                changed();
              },
              "after-interactive-callback": () => {
                state.interactive = false;
                delete target.dataset.asks;
              },
              // Turnstile retries by itself; a send in the meantime is told.
              "error-callback": () => {
                Object.assign(state, { token: "", failed: true });
                changed();
              },
            }) ?? "";
        },
        () => {
          // The next send tries again: the network may be back by then.
          started = false;
          state.failed = true;
          changed();
        }
      );
    };

    const observer =
      "IntersectionObserver" in window
        ? new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && state.start(), { rootMargin: NEAR })
        : undefined;
    if (observer && form.current) observer.observe(form.current);
    else state.start();

    return () => {
      gone = true;
      observer?.disconnect();
      if (state.id) (window as WithTurnstile).turnstile?.remove(state.id);
      Object.assign(state, { id: "", token: "", interactive: false, failed: false });
    };
  }, [form, slot]);

  // The token for one send, once the widget has one, or why there is none.
  const check = () =>
    new Promise<Check>((resolve) => {
      const state = widget.current;
      const finish = (result: Check) => {
        clearTimeout(timer);
        state.waiting.delete(settle);
        resolve(result);
      };
      const settle = () => {
        if (state.token) finish({ token: state.token });
        else if (state.interactive) finish({ problem: "interaction" });
        else if (state.failed) finish({ problem: "unavailable" });
      };
      const timer = setTimeout(() => finish({ problem: "pending" }), WAIT_MS);
      state.waiting.add(settle);
      state.start();
      settle();
    });

  // A token is good for one check: after each send the widget earns another.
  const renew = () => {
    const state = widget.current;
    state.token = "";
    if (state.id) (window as WithTurnstile).turnstile?.reset(state.id);
  };

  return { check, renew };
}

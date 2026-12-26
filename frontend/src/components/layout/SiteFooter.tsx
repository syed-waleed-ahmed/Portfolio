import ExternalLink from "@/components/ui/ExternalLink";
import { PERSON, SITE } from "@/content/site.ts";
import type { Route } from "@/routes.ts";
import { useContent } from "@/useContent.ts";

// The home page ends with the contact section, so there the address is not
// given a second time.
export default function SiteFooter({ route }: { route: Route }) {
  const { asides, footer } = useContent().words;
  const updated = new Intl.DateTimeFormat(footer.dates, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${SITE.updated}T00:00:00Z`)
  );
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        {route.kind !== "not-found" && <p className="aside">{asides.end}</p>}
        <p>
          &copy; {__BUILD_YEAR__} {PERSON.name}. {footer.reviewed} {updated}.
        </p>
        <ul className="site-footer__links">
          <li>
            <ExternalLink href={SITE.repository}>
              {footer.source}
              <span className="visually-hidden"> {footer.ofSite}</span>
            </ExternalLink>
          </li>
          {route.kind !== "home" && (
            <li>
              <a href={`mailto:${PERSON.email}`}>{PERSON.email}</a>
            </li>
          )}
        </ul>
      </div>
    </footer>
  );
}

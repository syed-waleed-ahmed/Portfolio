import Goodbye from "@/components/home/Goodbye";
import ExternalLink from "@/components/ui/ExternalLink";
import { PERSON, SITE } from "@/content/site.ts";
import type { Route } from "@/routes.ts";
import { useContent } from "@/useContent.ts";

// The home page ends as it begins, with a line every programmer has written
// (home/Goodbye.tsx), once and on no other page. Under it every page is signed as
// code is: with a comment, and with who is to blame, which is the way to the
// source. The other command writes an email. The home page has the contact
// section just before, so it is not given there a second time.
export default function SiteFooter({ route }: { route: Route }) {
  const { footer, asides } = useContent().words;
  return (
    <footer className="site-footer">
      {route.kind === "home" && <Goodbye />}
      <div className="container site-footer__line">
        <p className="aside">{asides.footer}</p>
        <ExternalLink href={SITE.repository}>
          git blame waleed
          <span className="visually-hidden">, {footer.source}</span>
        </ExternalLink>
        {route.kind !== "home" && (
          <a href={`mailto:${PERSON.email}`}>
            sudo hire waleed
            <span className="visually-hidden">, {footer.email}</span>
          </a>
        )}
      </div>
    </footer>
  );
}

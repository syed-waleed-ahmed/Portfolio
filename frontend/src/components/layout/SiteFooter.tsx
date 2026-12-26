import Ending from "@/components/home/Ending";
import ExternalLink from "@/components/ui/ExternalLink";
import { PERSON, SITE } from "@/content/site.ts";
import type { Route } from "@/routes.ts";
import { useContent } from "@/useContent.ts";

// Every page has an end that can be seen (home/Ending.tsx), and under it is signed
// as code is: with a comment, and with who is to blame, which is the way to the
// source. The other command writes an email. The home page has the contact
// section just before, so it is not given there a second time.
export default function SiteFooter({ route }: { route: Route }) {
  const { footer, asides } = useContent().words;
  return (
    <footer className="site-footer">
      <Ending kind={route.kind} />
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

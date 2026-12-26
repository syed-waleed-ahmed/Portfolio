import type { ReactNode } from "react";
import { useContent } from "@/useContent.ts";

interface Props {
  href: string;
  // Joins noopener and noreferrer rather than replacing them, such as "me" on
  // a link to one of the person's own profiles.
  rel?: string;
  className?: string;
  children: ReactNode;
}

// An off-site link, opened in a new tab. Screen-reader users are told about
// the new tab.
export default function ExternalLink({ href, rel, className, children }: Props) {
  const { newTab } = useContent().words;
  return (
    <a href={href} target="_blank" rel={rel ? `${rel} noopener noreferrer` : "noopener noreferrer"} className={className}>
      {children}
      <span className="visually-hidden"> ({newTab})</span>
    </a>
  );
}

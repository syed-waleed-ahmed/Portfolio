import Caret from "@/components/ui/Caret";
import CodeWall from "@/components/ui/CodeWall";
import { useContent } from "@/useContent.ts";

export default function NotFoundPage() {
  const { words } = useContent();
  const { title, says, wall } = words.missing;
  return (
    <>
      <CodeWall {...wall} comment={words.asides.missing} />
      <section className="container standalone" aria-labelledby="not-found-title">
        <h1 id="not-found-title" className="standalone__title">
          {title}
          <Caret />
        </h1>
        <p>{says}</p>
      </section>
    </>
  );
}

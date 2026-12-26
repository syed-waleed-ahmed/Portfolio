import Stage from "@/components/home/Stage";
import { useContent } from "@/useContent.ts";

// The Onboarding Assistant at MemorAIz (content/experience.ts) as a picture: a
// new client is asked two questions, and what they say fills in the form. The
// client is made up; the page says no more of the agent than the CV does.
export default function Interview() {
  const { line, asks, answers, profile, fields, made } = useContent().words.interview;
  return (
    <Stage name="interview" line={line}>
      <div className="interview">
        <ol className="interview__talk">
          {asks.map((ask, i) => (
            <li key={ask}>
              <p>{ask}</p>
              {/* Every second part is something the form asks for. */}
              <p>{answers[i]!.map((part, k) => (k % 2 ? <mark key={k}>{part}</mark> : part))}</p>
            </li>
          ))}
        </ol>
        <div className="interview__form">
          <p>{profile}</p>
          <dl>
            {fields.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>
                  <span>{value}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <p className="aside">{made}</p>
    </Stage>
  );
}

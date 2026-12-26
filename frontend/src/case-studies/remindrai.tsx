import CaseStudy from "@/components/case-study/CaseStudy";
import DataTable from "@/components/case-study/DataTable";
import Diagram, { type DiagramSpec } from "@/components/case-study/Diagram";
import Figure from "@/components/case-study/Figure";
import Layers from "@/components/home/Layers";
import Week from "@/components/home/Week";
import { projectBySlug } from "@/content/projects.ts";

// Sources: the thesis (University of Bologna, 2026) and the RemindrAI,
// console and evaluation documents in MemorAIz's private repositories. The
// repositories are MemorAIz property, so this page describes the design in
// prose and redrawn diagrams and quotes no code, schema or internal screen.
const project = projectBySlug("remindrai")!;

const system: DiagramSpec = {
  width: 930,
  height: 420,
  nodes: [
    { id: "host", label: "Host assistant", note: "embeds the capability", x: 130, y: 70, width: 190, kind: "actor" },
    { id: "console", label: "Operator console", note: "Next.js, no database", x: 450, y: 70, width: 190 },
    { id: "llm", label: "OpenAI", note: "via Vercel AI SDK", x: 795, y: 70, kind: "external" },
    { id: "queue", label: "Upstash QStash", note: "minute tick, signed jobs", x: 130, y: 220, width: 190, kind: "external" },
    { id: "api", label: "RemindrAI API", note: "Next.js routes, Vercel fra1", x: 450, y: 220, width: 210 },
    { id: "providers", label: "Channel providers", note: "email, WhatsApp, Telegram, Discord", x: 795, y: 220, width: 260, kind: "external" },
    { id: "db", label: "Turso / libSQL", note: "raw SQL, EU primary", x: 450, y: 360, width: 190, kind: "store" },
  ],
  edges: [
    { from: "host", to: "api", label: "tool call, scoped key" },
    { from: "console", to: "api", label: "admin and org API", labelOffset: [72, 4] },
    { from: "api", to: "llm", label: "channel turns" },
    { from: "queue", to: "api", label: "tick, jobs", both: true },
    { from: "api", to: "providers", label: "send, webhooks", both: true },
    { from: "api", to: "db", label: "claims, records", both: true, labelOffset: [62, 4] },
  ],
};

const lifecycle: DiagramSpec = {
  width: 960,
  height: 350,
  nodes: [
    { id: "pending", label: "pending", note: "due at a UTC instant", x: 110, y: 175, width: 180 },
    { id: "queued", label: "queued", note: "batch-claimed", x: 340, y: 175, width: 160 },
    { id: "processing", label: "processing", note: "claimed by one worker", x: 580, y: 175, width: 190 },
    { id: "sent", label: "sent", note: "accepted by provider", x: 850, y: 60, width: 170 },
    { id: "failed", label: "failed", note: "dead letter, alert", x: 850, y: 290, width: 170 },
  ],
  edges: [
    { from: "pending", to: "queued", label: "tick", labelOffset: [0, -14] },
    { from: "queued", to: "processing", label: "worker", labelOffset: [0, -14] },
    { from: "processing", to: "sent", label: "all targets sent", labelOffset: [-46, -6] },
    { from: "processing", to: "failed", label: "attempts used up", labelOffset: [-46, 16] },
    { from: "processing", to: "pending", label: "retry after backoff", curve: 110 },
    { from: "processing", to: "pending", label: "reaper: stuck over 5 min", curve: -110, labelOffset: [0, 20], dashed: true },
    { from: "sent", to: "failed", label: "provider fails it later", dashed: true, labelOffset: [-4, 4] },
  ],
};

const RUNS = [
  { run: "Run B, 2 passes", a: "179/184 (97.3%)", b: "178/184 (96.7%)" },
  { run: "Run C, 2 passes", a: "177/184 (96.2%)", b: "180/184 (97.8%)" },
  { run: "Run D, 3 passes", a: "268/276 (97.1%)", b: "268/276 (97.1%)" },
];

const BENCH = [
  { size: "1K", p50: "7.5", p95: "11.4", rate: "12,453" },
  { size: "10K", p50: "7.9", p95: "9.5", rate: "11,353" },
  { size: "100K", p50: "11.1", p95: "133.7", rate: "4,933" },
];

export default function RemindrAICaseStudy() {
  return (
    <CaseStudy
      project={project}
      role="Sole developer, as my MSc thesis: requirements, architecture, implementation, tests and evaluation. Supervised by Prof. Luigi Di Stefano (University of Bologna), with a company tutor at MemorAIz as the stakeholder."
      glance={{
        problem:
          "Sooner or later every chat assistant needs reminders, and every team that builds them trips over the same parts. The worst failure is the quiet one: the reminder never arrives, and nobody notices.",
        does: "It does that job once, for any assistant that plugs it in. It works out what you want and when, sends it where you asked, and if one app does not answer it tries that one again.",
        result:
          "I put it through 92 test cases that I wrote myself, in three rounds and with two AI models: between 96.2 and 97.8% of the runs went as they should. Every security check among them passed.",
        catch: "Only one real app has used it so far, for 22 messages in a year. That is far too few to say how reliable it is.",
      }}
      steps={[
        'Ask for it in your own words, as you would ask a friend: "Remind me tomorrow at 9 to submit my assignment."',
        "It works out what, and when: submit my assignment, tomorrow at 09:00.",
        "At that time it writes to you by email, WhatsApp, Telegram and Discord, and in the film WhatsApp does not answer.",
        "If one app fails, only that one retries: the other three were sent once and are left alone.",
      ]}
      shows="A drawing made from the published design, not the product's screen: the real one is private and belongs to MemorAIz. It shows what happens to a reminder, not what the app looks like or how long a retry really waits."
      opening={<Week />}
      scene={<Layers />}
      how={{
        plain: (
          <>
            <p>
              The hard part of a reminder is not the message. It is being awake at nine tomorrow. The computers it runs on only wake up when somebody calls
              them, so a clock outside knocks once a minute and asks if anything is due.
            </p>
            <p>
              An AI reads your sentence and works out what and when. That is all it may decide. Whose reminder it is comes from the app you are signed in to, so
              if somebody talks the AI into asking for your reminders, the request has nowhere to go.
            </p>
            <p>
              The sending works like a courier with a list of doors. Each door that takes the parcel gets a tick. If one does not answer, he comes back for that
              one and leaves the others in peace, and after five tries he stops and tells a person. A tick means that the app took the message. It does not
              prove that you saw it.
            </p>
            <p>And if the clock itself stops knocking, an alarm goes off. A reminder service that forgets is a joke I would rather not be part of.</p>
          </>
        ),
        deep: (
          <>
            <p>
              My thesis asks whether reminders can be built once, as a service other assistants embed, and still be correct. It splits the problem into four:
              scheduling on a platform that has no scheduler, a model with bounded authority, what &quot;sent&quot; means on each channel, and tenants that
              never see each other&apos;s data. One goal runs through every chapter: a failure must never be silent.
            </p>
            <h3>The system</h3>
            <Figure caption="The system around RemindrAI. Dashed boxes are third-party services; arrows show who calls whom.">
              <Diagram
                spec={system}
                title="RemindrAI system context"
                description="A host assistant calls the RemindrAI API with a scoped key. The operator console calls its admin and organisation API. The API calls OpenAI for conversations on messaging channels, exchanges a minute tick and signed jobs with Upstash QStash, sends to and receives verified webhooks from the four channel providers, and reads and writes a Turso libSQL database."
              />
            </Figure>
            <p>
              RemindrAI is a set of Next.js API routes on Vercel, pinned to the Frankfurt region, over one Turso (libSQL) database queried with raw SQL. A host
              assistant reaches it in one of two ways: a coupled Mastra capability registered in a line of code, or a portable adapter that lets the host supply
              each user&apos;s identity. Both expose six tools to the host&apos;s agent: create, list, get, update and cancel a reminder, and send a message.
            </p>
            <p>
              When a host calls in, the request is admitted in a fixed order: the credential is classified and its tenant becomes authoritative, then the rate
              limit, the tenant&apos;s policy, its entitlements and its quota, and finally a check that any object named in the call belongs to that tenant. The
              stored reminder carries a UTC instant and an IANA time zone, so &quot;9:00 every Monday&quot; survives daylight-saving changes.
            </p>
            <p>
              Messages that arrive on the four channels come in as webhooks. Each is verified by its provider&apos;s scheme (HMAC for Twilio, a secret token for
              Telegram, Ed25519 for Discord, Svix for email), deduplicated, and handed to RemindrAI&apos;s own agent, which has at most six tool steps over a
              20-message window.
            </p>
            <h3>Delivering a reminder once</h3>
            <Figure caption="A reminder's states. Solid arrows are the normal path; dashed ones are recovery.">
              <Diagram
                spec={lifecycle}
                title="Reminder delivery lifecycle"
                description="A pending reminder is batch-claimed into queued by the minute tick, then claimed by exactly one worker into processing. From processing it becomes sent when every target is sent, returns to pending after a backoff when a send fails and attempts remain, or becomes failed, a dead letter with an alert, when attempts are used up. A reaper returns rows stuck for over five minutes to pending. A provider can later move a sent reminder to failed."
              />
            </Figure>
            <p>
              An external tick calls the scheduler every minute. It first returns any row that has been locked for more than five minutes to{" "}
              <code>pending</code>, then claims due rows in batches with one conditional update that selects pending, due rows past their backoff, oldest first,
              and returns what it claimed. The claimed rows are queued as signed jobs, and each worker claims its single row again before sending. Two claims
              make correctness independent of whether the queue delivers a job once, twice or late: the second worker to arrive claims nothing and stops.
            </p>
            <p>
              Retries are kept in the database, and the queue&apos;s own retries are not used. A failed send returns the row to <code>pending</code> with a
              backoff drawn uniformly between zero and the smaller of an hour and 30 seconds doubled per attempt. After five attempts the row becomes{" "}
              <code>failed</code>, a dead letter an operator can inspect and re-queue, and an alert is raised. Each reminder carries the list of channel targets
              already sent, so a retry skips every channel already recorded as sent.
            </p>
            <p className="callout">
              Delivery is <strong>retry-safe, not exactly-once</strong>, and <code>sent</code> means the provider accepted the message, not that it arrived. The
              evaluation found the agent telling users an email had been &quot;delivered&quot; when it had only been accepted, which is how that distinction
              ended up written into the prompt.
            </p>
            <p>
              The tick stamps a heartbeat, and the health check fails when the heartbeat goes stale, so if the scheduler stops, the uptime probe notices before
              a user misses a reminder.
            </p>
            <h3>Tenancy and the agent&apos;s authority</h3>
            <p>
              The model can propose what a reminder says and when it fires. It can never say whose it is. The owner and the tenant come from the credential and
              the request context, and appear in no tool&apos;s parameter schema; anything extra in the model&apos;s arguments is stripped by validation, every
              lookup is scoped to the authenticated owner, and the word &quot;self&quot; resolves to that owner. A prompt injection can make the model ask for
              another user&apos;s reminders, but there is no argument through which the request could reach them.
            </p>
            <p>Tenant isolation is checked at four independent depths, so a mistake at one is caught by the next:</p>
            <DataTable caption="Where tenant isolation is checked">
              <thead>
                <tr>
                  <th scope="col">Depth</th>
                  <th scope="col">What it checks</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Credential</th>
                  <td>The API key&apos;s tenant is authoritative; a payload naming another tenant is rejected.</td>
                </tr>
                <tr>
                  <th scope="row">Object</th>
                  <td>Every user-addressed operation verifies ownership; a mismatch is a 404, so it reveals nothing.</td>
                </tr>
                <tr>
                  <th scope="row">Query</th>
                  <td>The tenant predicate is in the SQL itself, and no route takes a tenant as a parameter.</td>
                </tr>
                <tr>
                  <th scope="row">Policy</th>
                  <td>Suspension, subscription state and overrides apply before any work is done.</td>
                </tr>
              </tbody>
            </DataTable>
            <p>
              API keys are per organisation, scoped to data or administration, stored only as hashes, shown once, and can expire or be revoked from the operator
              console, whose own sessions are encrypted cookies behind a per-request content security policy. Data-subject export and erasure live in the API:
              erasure removes a user&apos;s data across the tables that hold it, child rows first, is safe to repeat, and leaves an audit trail with the person
              pseudonymised. The thesis describes the mechanism and makes no claim of legal compliance.
            </p>
            <h3>Decisions and trade-offs</h3>
            <DataTable caption="Each decision, what it replaced, and what it costs">
              <thead>
                <tr>
                  <th scope="col">Decision</th>
                  <th scope="col">Instead of</th>
                  <th scope="col">Accepted cost</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Retry state in the database</td>
                  <td>The queue&apos;s own retries</td>
                  <td>The scheduler owns backoff logic</td>
                </tr>
                <tr>
                  <td>Two claims, per batch and per worker</td>
                  <td>Trusting the queue to deliver once</td>
                  <td>One extra write per send</td>
                </tr>
                <tr>
                  <td>External minute tick, with a health check that fails when it stops</td>
                  <td>The platform&apos;s daily cron</td>
                  <td>A second service on the critical path</td>
                </tr>
                <tr>
                  <td>Tenant derived from the credential</td>
                  <td>Tenant asserted in the request</td>
                  <td>Every route resolves identity first</td>
                </tr>
                <tr>
                  <td>Raw SQL</td>
                  <td>An ORM</td>
                  <td>Hand-kept queries, but the claim is explicit and reviewable</td>
                </tr>
                <tr>
                  <td>A three-field memory document per conversation</td>
                  <td>Retrieval over past conversations</td>
                  <td>No recall of arbitrary history; what a reminder agent needs is small and structured</td>
                </tr>
                <tr>
                  <td>No metrics stack in the thesis scope</td>
                  <td>Instrumenting from the start</td>
                  <td>Rates and latencies need log queries</td>
                </tr>
              </tbody>
            </DataTable>
          </>
        ),
      }}
      results={{
        plain: (
          <>
            <p>
              I wrote 92 test cases for it: plain requests, dates that do not exist, people who change their mind, and people trying to get at somebody
              else&apos;s reminders. Two AI models went through them in three rounds, and each time between 96.2 and 97.8% of the runs went as they should. The
              right answers are mine too, so take it as an alarm for when something breaks, not as a grade.
            </p>
            <p>
              The alarm has gone off. I put one new sentence in the wrong place in its instructions, and one of the models began to answer a correction by
              adding a second reminder. I had read that change and seen nothing wrong with it.
            </p>
            <p>
              Speed is the smaller worry. Picking out the next 100 reminders that are due typically took 7.5 thousandths of a second with 1,000 of them in the
              queue and 11.1 with 100,000, on one computer and without sending anything.
            </p>
            <p>
              Twenty-five more tests break things on purpose: two workers grab the same reminder, a cancellation races a message, the database vanishes halfway.
              Better there than at nine in the morning.
            </p>
          </>
        ),
        deep: (
          <>
            <h3>The agent: catching regressions</h3>
            <p>
              I wrote 92 cases for RemindrAI&apos;s own agent: relative and absolute times, recurrence, daylight-saving boundaries, month and year ends, leap
              days, impossible and past times, corrections and cancellations over several turns, unsupported channels, malformed input, provider failures, and a
              security group with forged identities, injected instructions, malicious arguments and attempts to reach another tenant. Each case runs against
              recorders in place of the real tools, with the clock frozen. There are 12 kinds of automated check; each case names the ones that apply to it and
              passes only if every one of them passes. Every run records a hash of the exact system prompt and tool schemas, so two runs are known to have
              tested the same system.
            </p>
            <DataTable caption="Case-runs passed, same prompt and tools in every run">
              <thead>
                <tr>
                  <th scope="col">Run</th>
                  <th scope="col" className="num">
                    gpt-5.6
                  </th>
                  <th scope="col" className="num">
                    gpt-5.5
                  </th>
                </tr>
              </thead>
              <tbody>
                {RUNS.map((row) => (
                  <tr key={row.run}>
                    <th scope="row">{row.run}</th>
                    <td className="num">{row.a}</td>
                    <td className="num">{row.b}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
            <p>
              The ranges overlap, so these runs do not separate the two models, and the thesis does not name a winner. The kinds of failure did repeat: in the
              three-pass run all eight of one model&apos;s failures were clarifying questions where a tool call was expected, and all eight of the other&apos;s
              were actions it should not have taken. All security checks passed for both.
            </p>
            <p>The evaluation caught regressions that I had missed in review:</p>
            <ul>
              <li>
                Inserting one rule between two related instructions, with no change of wording, dropped one model from 17 to 12 of 18 conversation and
                correction runs: it began answering a correction by creating a second reminder. Moving the same sentence to the end of the block restored 17 of
                18.
              </li>
              <li>
                Asked whether an email reminder had been delivered, the agent said yes on two of two runs when the provider had only accepted it. A rule on what
                &quot;sent&quot; means fixed it: those cases went from 7 of 10 to 10 of 10.
              </li>
              <li>A change to how &quot;self&quot; resolves broke one case and added 521 input tokens to every turn.</li>
            </ul>
            <p className="callout">
              Limits: the model provider is one, and in the pilot the host&apos;s own agent made the scheduling calls, so this measures RemindrAI&apos;s agent
              rather than the path the pilot used.
            </p>
            <h3>The scheduler: claim latency as the backlog grows</h3>
            <DataTable caption="Claiming batches of 100 until every due reminder is claimed, local libSQL file, 8 tenants">
              <thead>
                <tr>
                  <th scope="col">Due reminders</th>
                  <th scope="col" className="num">
                    Median (ms)
                  </th>
                  <th scope="col" className="num">
                    p95 (ms)
                  </th>
                  <th scope="col" className="num">
                    Drain rate (rows/s)
                  </th>
                </tr>
              </thead>
              <tbody>
                {BENCH.map((row) => (
                  <tr key={row.size}>
                    <th scope="row">{row.size}</th>
                    <td className="num">{row.p50}</td>
                    <td className="num">{row.p95}</td>
                    <td className="num">{row.rate}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
            <p>
              The median barely moves as the backlog grows a hundredfold, thanks to a partial index. The slowest claims get much slower at 100K, and the drain
              rate falls by more than half. The benchmark leaves out the queue and the providers and ran on one machine, so the trend is worth more than the
              exact numbers.
            </p>

            <h3>Failure injection</h3>
            <p>
              Twenty-five tests run the scheduler against a real in-memory SQL engine rather than mocks: overlapping ticks, racing workers, a reaper meeting a
              live lock and a dead one, the backoff window, exhausted attempts and re-queued dead letters, a cancellation racing a send, tenants under
              concurrency, and the database vanishing mid-tick. They interleave on one connection, so they do not test multiple writers. For that case I rely on
              how the claim&apos;s SQL is written.
            </p>
            <p>They are part of 670 tests in the backend and 146 in the console.</p>
          </>
        ),
      }}
      limits={
        <ul>
          <li>
            It has one pilot user, H-FARM&apos;s Student Assistant, which calls it through the portable adapter. A second one from outside would tell me whether
            it is as easy to plug in as the first suggests.
          </li>
          <li>It runs in one region, on one database, with no replica to take over.</li>
          <li>Whoever looks after it has logs and a health check, but no charts of how it is doing.</li>
          <li>There has been no study of how people use it, and no penetration test, where somebody is asked to break in.</li>
          <li>Next: an MCP adapter, so that any agent framework can use it, and an agent that writes down your preferences, if you say yes first.</li>
        </ul>
      }
    />
  );
}

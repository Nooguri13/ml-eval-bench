import { papers } from "../data";
import { PageHeader } from "../components/ui";

export function Papers() {
  return (
    <div>
      <PageHeader
        kicker="Papers"
        title="The published work behind the standards."
        lede="These entries describe that work in the author's own terms: a deep reinforcement learning model for fraud detection, and a survey of large language models. The standards in this studio are the part of that work a new system can be graded against."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        {papers.map((paper) => (
          <article key={paper.id} className="flex flex-col border border-line bg-paper p-5 md:p-7">
            <p className="font-mono text-[11px] uppercase tracking-wider text-oxide">{paper.eyebrow}</p>
            <h2 className="mt-2 font-serif text-3xl leading-tight">{paper.title}</h2>
            {paper.body.map((paragraph) => (
              <p key={paragraph} className="mt-4 text-[15px] leading-7">
                {paragraph}
              </p>
            ))}
            <a href={paper.href} className="mt-6 text-sm underline decoration-line underline-offset-4">
              {paper.hrefLabel}
            </a>
          </article>
        ))}
      </div>
    </div>
  );
}

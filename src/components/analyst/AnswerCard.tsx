import { SaveInsightButton } from "@/components/insights/SaveInsightButton";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnswerRating } from "./AnswerRating";
import { AnswerResult } from "./AnswerResult";
import type { QuestionResponse } from "@/lib/api/client";

export function AnswerCard({ response, onOption, readOnly = false, exportRunId }: { response: QuestionResponse; onOption: (text: string) => void; readOnly?: boolean; exportRunId?: string | null }) {
  if (response.kind === "clarification" && response.clarification) {
    const clarification = response.clarification;
    return (
      <section aria-label="Clarification" className="rounded-lg border border-border bg-card p-4">
        <p className="whitespace-pre-wrap text-sm text-foreground">{clarification.question}</p>
        {clarification.options.length ? <div className="mt-3 flex flex-wrap gap-2">
          {clarification.options.map((option) => <Button key={option} variant="outline" size="sm" onClick={() => onOption(option)}>{option}</Button>)}
        </div> : null}
      </section>
    );
  }
  if (response.kind === "unsupported" && response.unsupported) {
    const unsupported = response.unsupported;
    return (
      <section aria-label="Unsupported question" className="rounded-lg border border-border bg-card p-4 text-sm">
        <p className="whitespace-pre-wrap text-foreground">{unsupported.reason}</p>
        {unsupported.missing_fields.length ? <div className="mt-3">
          <h3 className="font-medium text-foreground">Missing fields</h3>
          <ul className="mt-1 list-disc pl-5 text-muted-foreground">{unsupported.missing_fields.map((field) => <li key={field}>{field}</li>)}</ul>
        </div> : null}
        {unsupported.suggested_alternative ? <p className="mt-3 whitespace-pre-wrap text-muted-foreground"><span className="font-medium text-foreground">Try instead: </span>{unsupported.suggested_alternative}</p> : null}
      </section>
    );
  }
  if (response.kind !== "answer" || !response.answer) return null;
  const answer = response.answer;
  const simplified = (response.explanation_source ?? answer.explanation_source) === "template";
  return (
    <>
    <section aria-label="Explanation" className="rounded-lg border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-teal">Explanation</p>
      <h3 className="mt-2 whitespace-pre-wrap font-semibold text-foreground">{answer.headline}</h3>
      <div className="mt-3 space-y-2">{answer.details.map((detail, index) => <p key={index} className="whitespace-pre-wrap text-sm leading-6 text-foreground">{detail}</p>)}</div>
      {answer.caveats.length ? <ul className="mt-4 space-y-2">{answer.caveats.map((caveat, index) => <li key={index} className="flex gap-2 text-xs leading-5 text-muted-foreground"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /><span className="whitespace-pre-wrap">{caveat}</span></li>)}</ul> : null}
      {simplified ? <p className="mt-3 text-xs leading-5 text-muted-foreground">Standard wording is shown for this answer. The numbers and chart are not affected.</p> : null}
      {!response.result && !readOnly ? <div className="mt-4 border-t border-border pt-3"><AnswerRating runId={response.analysis_run_id}><SaveInsightButton runId={response.analysis_run_id} headline={answer.headline} /></AnswerRating></div> : null}
    </section>
    <AnswerResult response={response} readOnly={readOnly} {...(exportRunId !== undefined ? { exportRunId } : {})} />
    </>
  );
}

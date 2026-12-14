import type { RefObject } from "react";
import { Button } from "@/components/ui/button";
import { AnswerCard } from "./AnswerCard";
import { ProgressStages } from "./ProgressStages";
import { savedAnswer, type ConversationMessage } from "@/lib/analyst";
import type { AnalystRun } from "@/hooks/use-analyst-controller";

interface Props {
  messages: ConversationMessage[];
  run: AnalystRun | null;
  onRetrySaved: (message: ConversationMessage) => void;
  onOption: (text: string) => void;
  questionRef?: RefObject<HTMLDivElement | null>;
  answerRef?: RefObject<HTMLDivElement | null>;
}

export function ChatTranscript({ messages, run, onRetrySaved, onOption, questionRef, answerRef }: Props) {
  const questionSaved = run ? messages.some((m) => m.role === "user" && m.client_message_id === run.clientId) : false;
  const answerSaved = run?.answer ? messages.some((m) => savedAnswer(m)?.message_id === run.answer?.message_id) : false;
  return (
    <div className="w-full space-y-4">
      {messages.map((message) => {
        if (message.role === "user") return <div key={message.id} ref={run?.clientId === message.client_message_id ? questionRef : undefined} className="ml-auto max-w-[90%] sm:max-w-[80%]">
          <div className="rounded-lg bg-navy px-4 py-3 text-sm leading-6 text-navy-foreground"><p className="whitespace-pre-wrap break-words">{message.content}</p></div>
          {message.status === "failed" && run?.clientId !== message.client_message_id ? <Button variant="outline" size="sm" className="mt-2" onClick={() => onRetrySaved(message)}>Retry</Button> : null}
        </div>;
        const answer = savedAnswer(message);
        return <div key={message.id} ref={answer?.message_id === run?.answer?.message_id ? answerRef : undefined}>{answer ? <AnswerCard response={answer} onOption={onOption} /> : <div className="rounded-lg border border-border bg-card p-4 text-sm leading-6 text-foreground"><p className="whitespace-pre-wrap break-words">{message.content}</p></div>}</div>;
      })}
      {run && !questionSaved ? <div ref={questionRef} className="ml-auto max-w-[90%] rounded-lg bg-navy px-4 py-3 text-sm leading-6 text-navy-foreground sm:max-w-[80%]"><p className="whitespace-pre-wrap break-words">{run.text}</p></div> : null}
      {run?.status === "sending" ? <ProgressStages current={run.stage} /> : null}
      {run?.answer && !answerSaved ? <div ref={answerRef}><AnswerCard response={run.answer} onOption={onOption} /></div> : null}
    </div>
  );
}

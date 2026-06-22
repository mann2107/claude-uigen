"use client";

import { Message } from "ai";
import { cn } from "@/lib/utils";
import { User, Bot, Loader2, FilePlus, FileEdit, FileSearch, RotateCcw, FilePen, FileX, type LucideIcon } from "lucide-react";
import { MarkdownRenderer } from "./MarkdownRenderer";

/* Maps tool name + args.command to a human-readable label and icon */
function getToolMeta(toolName: string, args: Record<string, unknown>): { label: string; Icon: LucideIcon } {
  if (toolName === "str_replace_editor") {
    const cmd = args?.command as string;
    const map: Record<string, { label: string; Icon: LucideIcon }> = {
      create:      { label: "Creating",  Icon: FilePlus },
      str_replace: { label: "Editing",   Icon: FileEdit },
      insert:      { label: "Inserting", Icon: FileEdit },
      view:        { label: "Reading",   Icon: FileSearch },
      undo_edit:   { label: "Undoing",   Icon: RotateCcw },
    };
    return map[cmd] ?? { label: "Editing", Icon: FileEdit };
  }
  if (toolName === "file_manager") {
    const cmd = args?.command as string;
    if (cmd === "delete") return { label: "Deleting", Icon: FileX };
    return { label: "Renaming", Icon: FilePen };
  }
  return { label: toolName, Icon: FileEdit };
}

/* Badge shown for each tool call inside an assistant message */
function ToolCallBadge({ tool }: { tool: { toolName: string; args: Record<string, unknown>; state: string; result?: unknown } }) {
  const isDone = tool.state === "result" && tool.result !== undefined;
  const { label, Icon } = getToolMeta(tool.toolName, tool.args);
  const fileName = (tool.args?.path as string)?.split("/").pop() ?? tool.toolName;

  /* Fallback pill for unknown tools */
  if (tool.toolName !== "str_replace_editor" && tool.toolName !== "file_manager") {
    return (
      <div className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 bg-neutral-50 rounded-lg text-xs font-mono border border-neutral-200">
        {isDone ? (
          <div className="w-2 h-2 rounded-full bg-emerald-500" />
        ) : (
          <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
        )}
        <span className="text-neutral-700">{tool.toolName}</span>
      </div>
    );
  }

  return (
    <div className={cn(
      "inline-flex items-center gap-2 mt-2 px-3 py-2 rounded-lg border text-sm",
      isDone
        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
        : "bg-blue-50 border-blue-200 text-blue-700"
    )}>
      {isDone ? (
        <Icon className="w-4 h-4 text-emerald-600 shrink-0" />
      ) : (
        <Loader2 className="w-4 h-4 animate-spin text-blue-500 shrink-0" />
      )}
      <span className="font-medium">{label}</span>
      <span className="text-neutral-400">·</span>
      <span className="font-mono text-xs text-neutral-500">{fileName}</span>
    </div>
  );
}

interface MessageListProps {
  messages: Message[];
  isLoading?: boolean;
}

export function MessageList({ messages, isLoading }: MessageListProps) {
  return (
    <div className="flex flex-col h-full overflow-y-auto px-4 py-6">
      <div className="space-y-6 max-w-4xl mx-auto w-full">
        {messages.map((message) => (
          <div
            key={message.id || message.content}
            className={cn(
              "flex gap-4",
              message.role === "user" ? "justify-end" : "justify-start"
            )}
          >
            {message.role === "assistant" && (
              <div className="flex-shrink-0">
                <div className="w-9 h-9 rounded-lg bg-white border border-neutral-200 shadow-sm flex items-center justify-center">
                  <Bot className="h-4.5 w-4.5 text-neutral-700" />
                </div>
              </div>
            )}
            
            <div className={cn(
              "flex flex-col gap-2 max-w-[85%]",
              message.role === "user" ? "items-end" : "items-start"
            )}>
              <div className={cn(
                "rounded-xl px-4 py-3",
                message.role === "user" 
                  ? "bg-blue-600 text-white shadow-sm" 
                  : "bg-white text-neutral-900 border border-neutral-200 shadow-sm"
              )}>
                <div className="text-sm">
                  {message.parts ? (
                    <>
                      {message.parts.map((part, partIndex) => {
                        switch (part.type) {
                          case "text":
                            return message.role === "user" ? (
                              <span key={partIndex} className="whitespace-pre-wrap">{part.text}</span>
                            ) : (
                              <MarkdownRenderer
                                key={partIndex}
                                content={part.text}
                                className="prose-sm"
                              />
                            );
                          case "reasoning":
                            return (
                              <div key={partIndex} className="mt-3 p-3 bg-white/50 rounded-md border border-neutral-200">
                                <span className="text-xs font-medium text-neutral-600 block mb-1">Reasoning</span>
                                <span className="text-sm text-neutral-700">{part.reasoning}</span>
                              </div>
                            );
                          case "tool-invocation":
                            return (
                              <ToolCallBadge
                                key={partIndex}
                                tool={part.toolInvocation as { toolName: string; args: Record<string, unknown>; state: string; result?: unknown }}
                              />
                            );
                          case "source":
                            return (
                              <div key={partIndex} className="mt-2 text-xs text-neutral-500">
                                Source: {JSON.stringify(part.source)}
                              </div>
                            );
                          case "step-start":
                            return partIndex > 0 ? <hr key={partIndex} className="my-3 border-neutral-200" /> : null;
                          default:
                            return null;
                        }
                      })}
                      {isLoading &&
                        message.role === "assistant" &&
                        messages.indexOf(message) === messages.length - 1 && (
                          <div className="flex items-center gap-2 mt-3 text-neutral-500">
                            <Loader2 className="h-3 w-3 animate-spin" />
                            <span className="text-sm">Generating...</span>
                          </div>
                        )}
                    </>
                  ) : message.content ? (
                    message.role === "user" ? (
                      <span className="whitespace-pre-wrap">{message.content}</span>
                    ) : (
                      <MarkdownRenderer content={message.content} className="prose-sm" />
                    )
                  ) : isLoading &&
                    message.role === "assistant" &&
                    messages.indexOf(message) === messages.length - 1 ? (
                    <div className="flex items-center gap-2 text-neutral-500">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span className="text-sm">Generating...</span>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
            
            {message.role === "user" && (
              <div className="flex-shrink-0">
                <div className="w-9 h-9 rounded-lg bg-blue-600 shadow-sm flex items-center justify-center">
                  <User className="h-4.5 w-4.5 text-white" />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
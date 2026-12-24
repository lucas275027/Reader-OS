export interface ReaderCenterAiExchangeMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ReaderCenterAiExchange {
  question: string;
  answer: string;
}

export const getLatestReaderCenterAiExchange = (
  history: ReaderCenterAiExchangeMessage[]
): ReaderCenterAiExchange | null => {
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const message = history[index];
    if (message.role !== "assistant" || !message.content.trim()) continue;
    const previous = history[index - 1];
    const question =
      previous?.role === "user" && previous.content.trim()
        ? previous.content
        : "AI问书摘要";
    return {
      question,
      answer: message.content,
    };
  }
  return null;
};

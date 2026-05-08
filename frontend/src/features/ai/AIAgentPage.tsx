import { useState, useRef, useEffect } from 'react';
import { useLazyGetConversationHistoryQuery, useRunAgentMutation } from '@/store/apiSlice';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardTitle } from '@/components/ui/Card';
import { ChevronDown, Send, Bot, User } from 'lucide-react';
import type { AgentMessage } from '@/types';

const AI_CONVERSATION_STORAGE_KEY = 'aiConversationId';

const initialAssistantMessage: AgentMessage = {
  role: 'assistant',
  content: 'Hi! I am the Product Research Agent. Ask me to analyse products, compare suppliers, or research trends.',
  timestamp: new Date().toISOString(),
};

// ── AI Agent Chat Page ────────────────────────────────────────────────────────
// Chat UI for the LangGraph-powered product research assistant.

export default function AIAgentPage() {
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);
  const [messages, setMessages] = useState<AgentMessage[]>([initialAssistantMessage]);
  const [input, setInput] = useState('');
  const [conversationId, setConversationId] = useState<string | null>(
    () => localStorage.getItem(AI_CONVERSATION_STORAGE_KEY)
  );
  const bottomRef = useRef<HTMLDivElement>(null);
  const [loadConversationHistory] = useLazyGetConversationHistoryQuery();
  const [runAgent, { isLoading }] = useRunAgentMutation();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!conversationId) {
      return;
    }

    let isMounted = true;

    loadConversationHistory(conversationId)
      .unwrap()
      .then((history) => {
        if (!isMounted) {
          return;
        }

        if (history.messages.length) {
          setMessages(history.messages);
        }
      })
      .catch(() => {
        if (!isMounted) {
          return;
        }
        localStorage.removeItem(AI_CONVERSATION_STORAGE_KEY);
        setConversationId(null);
      });

    return () => {
      isMounted = false;
    };
  }, [conversationId, loadConversationHistory]);

  const handleSend = async () => {
    if (!input.trim()) return;
    const userMsg: AgentMessage = {
      role: 'user',
      content: input,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');

    try {
      const res = await runAgent({ prompt: input, conversation_id: conversationId ?? undefined }).unwrap();
      localStorage.setItem(AI_CONVERSATION_STORAGE_KEY, res.conversationId);
      setConversationId(res.conversationId);
      setMessages((prev) => [...prev, ...res.messages]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Sorry, the agent encountered an error.', timestamp: new Date().toISOString() },
      ]);
    }
  };

  return (
    <div className="flex h-full flex-col space-y-4">
      <div>
        <h1 className="text-2xl font-bold">AI Agent</h1>
        <p className="text-sm text-muted-foreground">
          Powered by LangGraph + LangChain with a local Ollama-backed model
        </p>
      </div>

      {/* Message thread */}
      <Card className="flex-1 overflow-hidden">
        <CardContent className="flex h-full flex-col p-0">
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((msg, i) => (
              <MessageBubble key={i} message={msg} />
            ))}
            {isLoading && (
              <div className="flex items-center gap-2 text-muted-foreground text-sm">
                <Bot className="h-4 w-4 animate-pulse" />
                Agent is thinking…
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="border-t p-4 flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
              placeholder="Ask about products, suppliers, trends…"
              className="flex-1 rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
            <Button onClick={handleSend} isLoading={isLoading} disabled={!input.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-dashed">
        <button
          type="button"
          onClick={() => setIsHowItWorksOpen((current) => !current)}
          className="flex w-full items-center justify-between px-6 py-4 text-left"
        >
          <div>
            <CardTitle className="text-sm">How It Works</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {isHowItWorksOpen ? 'Hide architecture notes' : 'Show architecture notes'}
            </p>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-muted-foreground transition-transform ${isHowItWorksOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {isHowItWorksOpen ? (
          <CardContent className="border-t pt-4 text-xs text-muted-foreground space-y-1">
            <p>• <strong>LangGraph</strong> defines the agent as a stateful graph: Router → Tool selection → Tool execution → Response generation</p>
            <p>• <strong>Tools available:</strong> web_search, db_product_lookup, image_classify (ONNX model)</p>
            <p>• <strong>Memory:</strong> Short-term via ConversationBufferMemory; long-term via MongoDB vector store</p>
            <p>• <strong>Client ML:</strong> TensorFlow.js hook (useTFModel) runs a MobileNet classifier in the browser for instant fabric image tagging</p>
          </CardContent>
        ) : null}
      </Card>
    </div>
  );
}

function renderInlineFormatting(content: string) {
  const parts = content.split(/(\*\*.*?\*\*)/g);

  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={`${part}-${index}`}>{part.slice(2, -2)}</strong>;
    }

    return <span key={`${part}-${index}`}>{part}</span>;
  });
}

function renderAssistantContent(content: string) {
  const blocks = content
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);

  return blocks.map((block, blockIndex) => {
    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
    const orderedItems = lines.filter((line) => /^\d+\.\s/.test(line));
    const bulletItems = lines.filter((line) => /^[-*•]\s/.test(line));

    if (orderedItems.length === lines.length) {
      return (
        <ol key={`ordered-${blockIndex}`} className="list-decimal space-y-2 pl-5">
          {orderedItems.map((line, lineIndex) => (
            <li key={`ordered-line-${lineIndex}`} className="pl-1 leading-7">
              {renderInlineFormatting(line.replace(/^\d+\.\s/, ''))}
            </li>
          ))}
        </ol>
      );
    }

    if (bulletItems.length === lines.length) {
      return (
        <ul key={`bullet-${blockIndex}`} className="list-disc space-y-2 pl-5">
          {bulletItems.map((line, lineIndex) => (
            <li key={`bullet-line-${lineIndex}`} className="pl-1 leading-7">
              {renderInlineFormatting(line.replace(/^[-*•]\s/, ''))}
            </li>
          ))}
        </ul>
      );
    }

    return (
      <p key={`paragraph-${blockIndex}`} className="leading-7">
        {renderInlineFormatting(block)}
      </p>
    );
  });
}

function MessageBubble({ message }: { message: AgentMessage }) {
  const isUser = message.role === 'user';
  const isTool = message.role === 'tool';

  if (isTool) {
    return (
      <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted rounded-md px-3 py-2">
        <span className="font-mono">[tool: {message.toolName}]</span>
        <span className="line-clamp-2">{message.content}</span>
      </div>
    );
  }

  return (
    <div className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${isUser ? 'bg-primary' : 'bg-secondary'}`}>
        {isUser ? <User className="h-4 w-4 text-primary-foreground" /> : <Bot className="h-4 w-4" />}
      </div>
      <div
        className={`max-w-[75%] rounded-lg px-4 py-2 text-sm ${
          isUser ? 'bg-primary text-primary-foreground' : 'bg-muted'
        }`}
      >
        {isUser ? message.content : <div className="space-y-3">{renderAssistantContent(message.content)}</div>}
      </div>
    </div>
  );
}

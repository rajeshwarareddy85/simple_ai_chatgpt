import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";

const API_URL = "http://localhost:8000/api/chat";

export default function App() {
  const [chats, setChats] = useState([{ id: 1, title: "New chat", messages: [] }]);
  const [activeId, setActiveId] = useState(1);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);
  const abortRef = useRef(null);

  const activeChat = chats.find((c) => c.id === activeId);
  const messages = activeChat.messages;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const updateChat = (id, updater) =>
    setChats((prev) => prev.map((c) => (c.id === id ? updater(c) : c)));

  const newChat = () => {
    const id = Date.now();
    setChats((prev) => [{ id, title: "New chat", messages: [] }, ...prev]);
    setActiveId(id);
  };

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const chatId = activeId;
    const history = [...messages, { role: "user", content: text }];

    // show user message + empty assistant bubble
    updateChat(chatId, (c) => ({
      ...c,
      title: c.messages.length === 0 ? text.slice(0, 30) : c.title,
      messages: [...history, { role: "assistant", content: "" }],
    }));
    setInput("");
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
        signal: controller.signal,
      });

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });

        updateChat(chatId, (c) => {
          const msgs = [...c.messages];
          const last = msgs[msgs.length - 1];
          msgs[msgs.length - 1] = { ...last, content: last.content + chunk };
          return { ...c, messages: msgs };
        });
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        updateChat(chatId, (c) => {
          const msgs = [...c.messages];
          msgs[msgs.length - 1] = {
            role: "assistant",
            content: "Could not reach the server. Check that the backend is running on port 8000.",
          };
          return { ...c, messages: msgs };
        });
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  };

  const stop = () => abortRef.current?.abort();

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <button className="new-chat" onClick={newChat}>+ New chat</button>
        <div className="chat-list">
          {chats.map((c) => (
            <button
              key={c.id}
              className={"chat-item" + (c.id === activeId ? " active" : "")}
              onClick={() => setActiveId(c.id)}
            >
              {c.title}
            </button>
          ))}
        </div>
      </aside>

      <main className="main">
        <div className="messages">
          {messages.length === 0 ? (
            <div className="empty">
              <h1>What can I help you with?</h1>
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={"row " + m.role}>
                <div className="bubble">
                  {m.role === "assistant" ? (
                    m.content ? <ReactMarkdown>{m.content}</ReactMarkdown> : <span className="dots">Thinking…</span>
                  ) : (
                    m.content
                  )}
                </div>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        <div className="composer-wrap">
          <div className="composer">
            <textarea
              rows={1}
              value={input}
              placeholder="Message the assistant"
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
            />
            {loading ? (
              <button className="send stop" onClick={stop} aria-label="Stop">■</button>
            ) : (
              <button className="send" onClick={sendMessage} disabled={!input.trim()} aria-label="Send">↑</button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

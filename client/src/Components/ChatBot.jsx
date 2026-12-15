import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useData } from "../context/DataContext";
import { useTheme } from "../context/themeContext";
import { t } from "../i18n";
import { askAssistant, suggestions } from "../utilities/assistant";

const ChatBot = () => {
  useLocation(); // re-check login when the page changes
  const data = useData();
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [messages, setMessages] = useState(() => [
    { from: "bot", text: t("Hi! Ask me about your business.") },
  ]);
  const end = useRef(null);
  const loggedIn = Boolean(localStorage.getItem("token"));

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages, open]);

  // Only for logged-in users
  if (!loggedIn) return null;

  const send = async (question) => {
    const clean = question.trim();
    if (!clean) return;
    setText("");
    setMessages((list) => [...list, { from: "user", text: clean }]);
    const reply = await askAssistant(clean, data);
    setMessages((list) => [...list, { from: "bot", text: reply }]);
  };

  return (
    <div className={theme}>
      {open && (
        <section
          aria-label={t("Assistant")}
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          className="fixed bottom-20 right-4 z-40 flex h-[28rem] max-h-[70vh] w-[calc(100%-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
        >
          <header className="flex items-center justify-between bg-indigo-600 px-4 py-3 text-white">
            <h2 className="font-semibold">{t("SimpleBooks assistant")}</h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("Close chat")}
              className="text-xl"
            >
              ×
            </button>
          </header>

          <div
            className="flex-1 space-y-3 overflow-y-auto p-4 text-sm"
            aria-live="polite"
          >
            {messages.map((m, i) => (
              <p
                key={i}
                className={`w-fit max-w-[85%] whitespace-pre-line rounded-2xl px-3 py-2 ${
                  m.from === "user"
                    ? "ml-auto bg-indigo-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800"
                }`}
              >
                {m.text}
              </p>
            ))}
            <div ref={end} />
          </div>

          <div className="flex gap-2 overflow-x-auto px-4 pb-2">
            {suggestions().map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                className="shrink-0 rounded-full border border-slate-200 px-3 py-1 text-xs hover:border-indigo-500 dark:border-slate-700"
              >
                {s}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(text);
            }}
            className="flex gap-2 border-t border-slate-200 p-3 dark:border-slate-800"
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("Type a question")}
              aria-label={t("Your question")}
              autoFocus
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700"
            />
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {t("Send")}
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? t("Close chat") : t("Open chat")}
        className="fixed bottom-4 right-4 z-40 grid size-14 place-items-center rounded-full bg-indigo-600 text-white shadow-lg transition hover:scale-105 hover:bg-indigo-700"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-7"
          aria-hidden="true"
        >
          {open ? (
            <path d="M6 6l12 12M18 6L6 18" />
          ) : (
            <>
              {/* robot face */}
              <rect x="4" y="8" width="16" height="12" rx="4" />
              <path d="M12 8V4M2 13v3M22 13v3M9 17h6" />
              <circle cx="12" cy="3.5" r="1" />
              <circle cx="9" cy="13" r="0.8" fill="currentColor" />
              <circle cx="15" cy="13" r="0.8" fill="currentColor" />
            </>
          )}
        </svg>
      </button>
    </div>
  );
};

export default ChatBot;

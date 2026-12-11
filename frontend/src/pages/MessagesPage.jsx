import { useState } from "react";
import { Send } from "lucide-react";
import { Conversation } from "../components/Conversation.jsx";
import { conversations as initialConversations } from "../mockData.js";

export function MessagesPage()
{
  const [conversations, setConversations] = useState(initialConversations);
  const [selectedId, setSelectedId] = useState(initialConversations[0]?.id);
  const [search, setSearch] = useState("");
  const [messageText, setMessageText] = useState("");
  const selectedConversation = conversations.find(({ id }) => id === selectedId);
  const visibleConversations = conversations.filter(({ name }) =>
    name.toLowerCase().includes(search.trim().toLowerCase()));

  function sendMessage(event)
  {
    event.preventDefault();
    const text = messageText.trim();
    if (!text || !selectedConversation)
      return;

    setConversations((current) => current.map((conversation) =>
    {
      if (conversation.id !== selectedConversation.id)
        return conversation;
      const nextMessageId = Math.max(0, ...conversation.messages.map(({ id }) => id)) + 1;
      return {
        ...conversation,
        lastMessage: text,
        time: "Now",
        messages: [...conversation.messages, { id: nextMessageId, text, isMine: true }],
      };
    }));
    setMessageText("");
  }

  return (
    <section className="mx-auto flex w-full max-w-7xl flex-1 px-4 py-4 sm:px-6">
      <div className="flex min-h-[32rem] w-full overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
        <aside className="w-[38%] min-w-56 border-r border-border bg-roommate-accent/10 p-4 sm:p-6">
          <h1 className="text-2xl font-bold text-foreground">Messages</h1>
          <label className="mt-4 block">
            <span className="sr-only">Search conversations</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search conversations..."
              className="w-full rounded-lg border border-border bg-surface p-3"
            />
          </label>
          <div>
            {visibleConversations.map((conversation) => (
              <Conversation
                key={conversation.id}
                conversation={conversation}
                selected={selectedId === conversation.id}
                onSelect={() => setSelectedId(conversation.id)}
              />
            ))}
          </div>
        </aside>

        {selectedConversation ? (
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-3 border-b border-border bg-surface p-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-roommate-accent/15 font-semibold">
                {selectedConversation.name
                  .split(/\s+/)
                  .map((part) => part[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-semibold">{selectedConversation.name}</h2>
                <p className="text-sm text-muted">Active now</p>
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-6">
              {selectedConversation.messages.map((message) => (
                <p
                  key={message.id}
                  className={`max-w-[80%] rounded-xl p-3 ${
                    message.isMine
                      ? "self-end bg-forest/90 text-white"
                      : "self-start bg-roommate-accent/20"
                  }`}
                >
                  {message.text}
                </p>
              ))}
            </div>

            <form
              onSubmit={sendMessage}
              className="flex gap-3 border-t border-border bg-surface p-4"
            >
              <label className="sr-only" htmlFor="message-text">
                Write a message
              </label>
              <input
                id="message-text"
                type="text"
                placeholder="Write a message..."
                value={messageText}
                onChange={(event) => setMessageText(event.target.value)}
                className="min-w-0 flex-1 rounded-lg bg-roommate-accent/10 p-3"
              />
              <button
                type="submit"
                aria-label="Send message"
                className="cursor-pointer rounded-lg bg-forest p-3 text-white"
              >
                <Send size={20} aria-hidden="true" />
              </button>
            </form>
          </div>
        ) : (
          <div className="grid flex-1 place-items-center p-6 text-center text-muted">
            No conversations found.
          </div>
        )}
      </div>
    </section>
  );
}

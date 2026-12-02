
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Send,
  MessageSquare,
  UserRound,
  Mail,
  Phone,
  Clock3,
  CheckCheck,
  Lock,
  LockOpen,
  Inbox,
  ArrowLeft,
} from "lucide-react";
import API from "../../services/api";
import "./Messages.css";

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function shortTime(value) {
  if (!value) return "";

  return new Date(value).toLocaleString("en-KE", {
    hour: "2-digit",
    minute: "2-digit",
    day: "numeric",
    month: "short",
  });
}

function getInitials(name = "Customer") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function Messages() {
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [reply, setReply] = useState("");

  const [loading, setLoading] = useState(true);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadConversations = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = {
        search: search.trim() || undefined,
        status: statusFilter,
      };

      const response = await API.get("/api/admin/messages", { params });

      setConversations(response.data.conversations || []);
    } catch (err) {
      console.error("Load conversations error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to load customer conversations."
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const loadConversation = async (conversationId) => {
    try {
      setConversationLoading(true);
      setError("");
      setSuccess("");

      const response = await API.get(
        `/api/admin/messages/${conversationId}`
      );

      const conversation = response.data.conversation;

      setSelectedConversation(conversation);
      setMessages(conversation.messages || []);

      // Refresh unread counts after opening the conversation.
      setConversations((previous) =>
        previous.map((item) =>
          item.id === conversationId
            ? { ...item, unreadCount: 0 }
            : item
        )
      );
    } catch (err) {
      console.error("Load conversation error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to open this conversation."
      );
    } finally {
      setConversationLoading(false);
    }
  };

  const handleSendReply = async (event) => {
    event.preventDefault();

    const content = reply.trim();

    if (!content || !selectedConversation || sending) return;

    if (selectedConversation.status === "CLOSED") {
      setError("Reopen this conversation before replying.");
      return;
    }

    try {
      setSending(true);
      setError("");
      setSuccess("");

      await API.post(
        `/api/admin/messages/${selectedConversation.id}/reply`,
        { content }
      );

      setReply("");

      await loadConversation(selectedConversation.id);
      await loadConversations();

      setSuccess("Your reply has been sent.");
    } catch (err) {
      console.error("Send reply error:", err);
      setError(
        err.response?.data?.message || "Unable to send your reply."
      );
    } finally {
      setSending(false);
    }
  };

  const handleConversationStatus = async () => {
    if (!selectedConversation || statusUpdating) return;

    const nextStatus =
      selectedConversation.status === "OPEN" ? "CLOSED" : "OPEN";

    const confirmed = window.confirm(
      `${nextStatus === "CLOSED" ? "Close" : "Reopen"} this conversation?`
    );

    if (!confirmed) return;

    try {
      setStatusUpdating(true);
      setError("");
      setSuccess("");

      await API.patch(
        `/api/admin/messages/${selectedConversation.id}/status`,
        { status: nextStatus }
      );

      setSelectedConversation((previous) => ({
        ...previous,
        status: nextStatus,
      }));

      setSuccess(
        nextStatus === "CLOSED"
          ? "Conversation closed."
          : "Conversation reopened."
      );

      await loadConversations();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to update conversation status."
      );
    } finally {
      setStatusUpdating(false);
    }
  };

  const filteredConversations = useMemo(() => {
    return conversations;
  }, [conversations]);

  const openCount = conversations.filter(
    (item) => item.status === "OPEN"
  ).length;

  const unreadCount = conversations.reduce(
    (total, item) => total + (item.unreadCount || 0),
    0
  );

  const selectedCustomer = selectedConversation?.customer;

  return (
    <div className="admin-page-content messages-page">
      <div className="messages-page-heading">
        <div>
          <span className="messages-eyebrow">CUSTOMER SUPPORT</span>
          <h1>Messages</h1>
          <p>
            Manage customer enquiries and keep conversations moving.
          </p>
        </div>

        <button
          type="button"
          className="messages-refresh-button"
          onClick={loadConversations}
          disabled={loading}
        >
          <RefreshCw size={16} className={loading ? "messages-spin" : ""} />
          Refresh inbox
        </button>
      </div>

      {success && (
        <div className="messages-alert messages-alert-success">
          <CheckCheck size={17} />
          {success}
        </div>
      )}

      {error && (
        <div className="messages-alert messages-alert-error">
          {error}
        </div>
      )}

      <div className="messages-stats">
        <div className="messages-stat-card">
          <span>Total conversations</span>
          <strong>{conversations.length}</strong>
          <MessageSquare size={20} />
        </div>

        <div className="messages-stat-card">
          <span>Open conversations</span>
          <strong>{openCount}</strong>
          <Inbox size={20} />
        </div>

        <div className="messages-stat-card">
          <span>Unread messages</span>
          <strong>{unreadCount}</strong>
          <Mail size={20} />
        </div>
      </div>

      <div className="messages-workspace">
        <aside
          className={`messages-inbox ${
            selectedConversation ? "messages-inbox-hidden-mobile" : ""
          }`}
        >
          <div className="messages-inbox-heading">
            <div>
              <h2>Inbox</h2>
              <span>{conversations.length} conversations</span>
            </div>
            <MessageSquare size={20} />
          </div>

          <div className="messages-search">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search customers..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="messages-filter">
            <button
              type="button"
              className={statusFilter === "ALL" ? "active" : ""}
              onClick={() => setStatusFilter("ALL")}
            >
              All
            </button>

            <button
              type="button"
              className={statusFilter === "OPEN" ? "active" : ""}
              onClick={() => setStatusFilter("OPEN")}
            >
              Open
            </button>

            <button
              type="button"
              className={statusFilter === "CLOSED" ? "active" : ""}
              onClick={() => setStatusFilter("CLOSED")}
            >
              Closed
            </button>
          </div>

          <div className="messages-conversation-list">
            {loading ? (
              <div className="messages-list-state">
                Loading conversations...
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="messages-list-state">
                <Inbox size={32} />
                <strong>No conversations found</strong>
                <span>Customer messages will appear here.</span>
              </div>
            ) : (
              filteredConversations.map((conversation) => {
                const latest = conversation.latestMessage;
                const isSelected =
                  selectedConversation?.id === conversation.id;

                return (
                  <button
                    type="button"
                    key={conversation.id}
                    className={`messages-conversation ${
                      isSelected ? "selected" : ""
                    }`}
                    onClick={() => loadConversation(conversation.id)}
                  >
                    <div className="messages-avatar">
                      {getInitials(conversation.customer?.fullName)}
                    </div>

                    <div className="messages-conversation-main">
                      <div className="messages-conversation-top">
                        <strong>
                          {conversation.customer?.fullName || "Customer"}
                        </strong>
                        <time>{shortTime(latest?.createdAt)}</time>
                      </div>

                      <p className="messages-preview">
                        {latest?.content || "No messages yet"}
                      </p>

                      <div className="messages-conversation-bottom">
                        <span
                          className={`messages-status ${
                            conversation.status === "OPEN"
                              ? "is-open"
                              : "is-closed"
                          }`}
                        >
                          {conversation.status}
                        </span>

                        {conversation.unreadCount > 0 && (
                          <span className="messages-unread-count">
                            {conversation.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <section
          className={`messages-chat-panel ${
            selectedConversation ? "messages-chat-mobile-active" : ""
          }`}
        >
          {!selectedConversation ? (
            <div className="messages-chat-empty">
              <div className="messages-empty-icon">
                <MessageSquare size={32} />
              </div>
              <h2>Your conversations</h2>
              <p>
                Select a customer conversation from the inbox to read
                messages and send a reply.
              </p>
            </div>
          ) : (
            <>
              <div className="messages-chat-header">
                <div className="messages-chat-customer">
                  <button
                    type="button"
                    className="messages-back-button"
                    onClick={() => setSelectedConversation(null)}
                    aria-label="Back to inbox"
                  >
                    <ArrowLeft size={19} />
                  </button>

                  <div className="messages-avatar messages-avatar-large">
                    {getInitials(selectedCustomer?.fullName)}
                  </div>

                  <div>
                    <h2>{selectedCustomer?.fullName || "Customer"}</h2>
                    <span>
                      {selectedConversation.status === "OPEN"
                        ? "Conversation open"
                        : "Conversation closed"}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className={`messages-status-button ${
                    selectedConversation.status === "CLOSED"
                      ? "reopen"
                      : ""
                  }`}
                  onClick={handleConversationStatus}
                  disabled={statusUpdating}
                >
                  {selectedConversation.status === "OPEN" ? (
                    <>
                      <Lock size={15} />
                      Close
                    </>
                  ) : (
                    <>
                      <LockOpen size={15} />
                      Reopen
                    </>
                  )}
                </button>
              </div>

              <div className="messages-customer-details">
                <span>
                  <Mail size={14} />
                  {selectedCustomer?.email || "No email"}
                </span>

                <span>
                  <Phone size={14} />
                  {selectedCustomer?.phone || "No phone"}
                </span>

                <span>
                  <Clock3 size={14} />
                  Started {formatDate(selectedConversation.createdAt)}
                </span>
              </div>

              <div className="messages-chat-body">
                {conversationLoading ? (
                  <div className="messages-list-state">
                    Loading messages...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="messages-list-state">
                    No messages in this conversation yet.
                  </div>
                ) : (
                  messages.map((message) => {
                    const isAdmin = message.sender?.role === "ADMIN";

                    return (
                      <div
                        key={message.id}
                        className={`messages-bubble-row ${
                          isAdmin ? "admin-message" : "customer-message"
                        }`}
                      >
                        {!isAdmin && (
                          <div className="messages-mini-avatar">
                            {getInitials(message.sender?.fullName)}
                          </div>
                        )}

                        <div className="messages-bubble-wrap">
                          <div className="messages-bubble">
                            {message.content}
                          </div>

                          <div className="messages-bubble-meta">
                            {isAdmin ? "You" : message.sender?.fullName}
                            {" · "}
                            {shortTime(message.createdAt)}
                            {isAdmin && <CheckCheck size={13} />}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                className="messages-reply-form"
                onSubmit={handleSendReply}
              >
                {selectedConversation.status === "CLOSED" ? (
                  <div className="messages-closed-notice">
                    <Lock size={16} />
                    This conversation is closed. Reopen it to send a reply.
                  </div>
                ) : (
                  <>
                    <textarea
                      value={reply}
                      onChange={(event) => setReply(event.target.value)}
                      placeholder="Write your reply to the customer..."
                      rows={3}
                      maxLength={5000}
                    />

                    <div className="messages-reply-footer">
                      <span>{reply.length}/5000 characters</span>

                      <button
                        type="submit"
                        disabled={!reply.trim() || sending}
                      >
                        <Send size={16} />
                        {sending ? "Sending..." : "Send reply"}
                      </button>
                    </div>
                  </>
                )}
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default Messages;

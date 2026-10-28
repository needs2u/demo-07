import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/PageHeader";
import { useState, useEffect, useRef } from "react";
import { Search, Send, User } from "lucide-react";
import { io, Socket } from "socket.io-client";
import { format } from "date-fns";
import { apiClient, SOCKET_URL, socketAuth } from "@/lib/api";

export const Route = createFileRoute("/support")({
  component: SupportChatPage,
});

function SupportChatPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [workers, setWorkers] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"customers" | "workers">("customers");
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState("");
  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Fetch users who have active chats — was a one-shot fetch on mount
    // only, so a customer/worker starting a NEW chat while this page was
    // already open never appeared in the sidebar list until a manual
    // reload. Messages themselves are already live via the socket below;
    // this just keeps the conversation list itself current the same way.
    const fetchChatUsers = () => {
      apiClient.get('/chat/users')
        .then(({ data }) => {
          if (data.users) {
            setUsers(data.users.map((u: any) => ({ ...u, type: "customer" })));
            setWorkers(data.workers.map((w: any) => ({ ...w, type: "worker" })));
          } else {
            // Fallback if backend wasn't updated yet or returns array
            setUsers(Array.isArray(data) ? data.map((u: any) => ({ ...u, type: "customer" })) : []);
          }
        })
        .catch(console.error);
    };

    fetchChatUsers();
    const intervalId = setInterval(fetchChatUsers, 30_000);
    window.addEventListener('focus', fetchChatUsers);

    socketRef.current = io(SOCKET_URL, { auth: socketAuth });

    return () => {
      socketRef.current?.disconnect();
      clearInterval(intervalId);
      window.removeEventListener('focus', fetchChatUsers);
    };
  }, []);

  useEffect(() => {
    if (selectedUser) {
      // Fetch chat history for selected user
      apiClient.get(`/chat/history/${selectedUser.id}`, { params: { type: selectedUser.type } })
        .then(({ data }) => {
          setMessages(data);
          scrollToBottom();
        })
        .catch(console.error);

      // Join room
      socketRef.current?.emit("join_support_room", selectedUser.type === "customer" ? { userId: selectedUser.id } : { workerId: selectedUser.id });
    }
  }, [selectedUser]);

  useEffect(() => {
    const handleReceive = (newMessage: any) => {
      const idMatch = selectedUser?.type === "customer" ? newMessage.userId === selectedUser.id : newMessage.workerId === selectedUser.id;
      if (selectedUser && idMatch) {
        setMessages((prev) => [...prev, newMessage]);
        scrollToBottom();
      } else {
        // Refresh users list to update previews
        apiClient.get('/chat/users')
          .then(({ data }) => {
             if (data.users) {
               setUsers(data.users.map((u: any) => ({ ...u, type: "customer" })));
               setWorkers(data.workers.map((w: any) => ({ ...w, type: "worker" })));
             }
          });
      }
    };

    socketRef.current?.on("receive_support_message", handleReceive);

    return () => {
      socketRef.current?.off("receive_support_message", handleReceive);
    };
  }, [selectedUser]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  const sendMessage = () => {
    if (!inputText.trim() || !selectedUser) return;

    const text = inputText.trim();
    setInputText("");

    socketRef.current?.emit("send_support_message", {
      userId: selectedUser.type === "customer" ? selectedUser.id : undefined,
      workerId: selectedUser.type === "worker" ? selectedUser.id : undefined,
      text,
      isUser: false, // Admin is NOT the user
    });
  };

  const displayList = activeTab === "customers" ? users : workers;

  return (
    <AdminShell>
      <PageHeader
        title="Live Support"
        description="Real-time chat with customers and workers in need of assistance."
      />
      <div className="flex h-[calc(100vh-140px)] w-full overflow-hidden rounded-xl border bg-background shadow-sm m-6 max-w-[calc(100%-48px)]">
        
        {/* Users Sidebar */}
        <div className="w-80 border-r bg-muted/20 flex flex-col">
          <div className="p-4 border-b flex gap-2">
            <button
              onClick={() => { setActiveTab("customers"); setSelectedUser(null); }}
              className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === "customers" ? "bg-primary text-primary-foreground shadow-sm" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
            >
              Customers
            </button>
            <button
              onClick={() => { setActiveTab("workers"); setSelectedUser(null); }}
              className={`flex-1 py-1.5 text-sm font-medium rounded-md transition-colors ${activeTab === "workers" ? "bg-primary text-primary-foreground shadow-sm" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
            >
              Partners
            </button>
          </div>
          <div className="p-4 border-b">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder={`Search ${activeTab}...`}
                className="w-full rounded-md border bg-background pl-9 pr-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {displayList.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                No active support chats
              </div>
            ) : (
              displayList.map((u) => (
                <button
                  key={u.id}
                  onClick={() => setSelectedUser(u)}
                  className={`w-full text-left p-4 border-b flex items-start gap-3 hover:bg-muted/50 transition-colors ${
                    selectedUser?.id === u.id ? "bg-muted" : ""
                  }`}
                >
                  <div className="bg-primary/10 text-primary w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-1">
                      <p className="text-sm font-medium truncate text-foreground">{u.name}</p>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {u.messages?.[0]?.text || "Started a chat"}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col bg-background">
          {selectedUser ? (
            <>
              {/* Chat Header */}
              <div className="p-4 border-b flex items-center gap-3 bg-card shadow-sm z-10">
                <div className="bg-primary/10 text-primary w-10 h-10 rounded-full flex items-center justify-center">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{selectedUser.name}</h3>
                  <p className="text-xs text-muted-foreground">{selectedUser.email}</p>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((msg, i) => {
                  const isAdmin = !msg.isUser;
                  return (
                    <div
                      key={msg.id || i}
                      className={`flex ${isAdmin ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[70%] rounded-2xl px-4 py-2 ${
                          isAdmin
                            ? "bg-primary text-primary-foreground rounded-br-sm"
                            : "bg-muted text-foreground rounded-bl-sm"
                        }`}
                      >
                        <p className="text-sm">{msg.text}</p>
                        <p className={`text-[10px] mt-1 ${isAdmin ? "text-primary-foreground/70 text-right" : "text-muted-foreground"}`}>
                          {msg.createdAt ? format(new Date(msg.createdAt), "HH:mm") : "Just now"}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Input Box */}
              <div className="p-4 border-t bg-card">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                    placeholder="Type a reply..."
                    className="flex-1 rounded-full border bg-background px-4 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    onClick={sendMessage}
                    disabled={!inputText.trim()}
                    className="bg-primary text-primary-foreground p-2.5 rounded-full shadow-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
              <div className="bg-muted p-4 rounded-full mb-4">
                <User className="w-8 h-8 opacity-50" />
              </div>
              <p>Select a customer to start chatting</p>
            </div>
          )}
        </div>

      </div>
    </AdminShell>
  );
}

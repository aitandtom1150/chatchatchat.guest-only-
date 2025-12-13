import { useState } from "react";
import { useNavigate } from "react-router-dom";

export default function Home() {
  const nav = useNavigate();
  const [room, setRoom] = useState("");
  const [name, setName] = useState("");

  const onEnter = (e: React.FormEvent) => {
    e.preventDefault();
    const r = room.trim();
    if (!r) return;
    const q = name.trim() ? `?name=${encodeURIComponent(name.trim())}` : "";
    nav(`/chat/${encodeURIComponent(r)}${q}`);
  };
  const [hover, setHover] = useState(false);
  return (
    <div
      style={{
        background: "",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        height: "100vh",
      }}
    >
      <div style={{ width: "50%", maxWidth: 500, minWidth: 280 }}>
        <h1 style={{ textAlign: "center", marginBottom: 24, color: "white" }}>
          chatchatchat
        </h1>
        <form onSubmit={onEnter} style={{ display: "grid", gap: 12 }}>
          <input
            placeholder="Room name"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            style={{
              padding: "12px 14px",
              fontSize: 16,
              borderRadius: 16,
              border: "none",
              outline: "none",
              background: "#454545",
              color: "white",
            }}
          />
          <input
            placeholder="name (Optional)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{
              padding: "12px 14px",
              fontSize: 16,
              borderRadius: 16,
              border: "none",
              outline: "none",
              background: "#454545",
              color: "white",
            }}
          />
          <button
            onMouseLeave={() => setHover(false)}
            onMouseEnter={() => setHover(true)}
            type="submit"
            style={{
              padding: "12px 16px",
              borderRadius: 16,
              fontSize: 16,
              fontWeight: 600,
              border: "none",
              outline: "none",
              background: hover ? "#cb5c0d" : "#e87800",
              color: "white"
            }}
          >
            OK
          </button>
        </form>
        <p
          style={{
            marginTop: 12,
            opacity: 0.7,
            fontSize: 14,
            textAlign: "center",
            color: "white",
          }}
        >
          ***Does not save conversation history***
        </p>
      </div>
    </div>
  );
}

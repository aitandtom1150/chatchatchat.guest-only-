# 💬 chatchatchat (Guest Chat Web App)

A lightweight **real-time chat web app** designed for **guest users** — no login required.

This project was created to solve a real problem in university classrooms. Many students use **public computers**, and sharing code or messages through platforms like **Microsoft Teams or Gmail** is slow and risky (especially if someone forgets to log out).

**chatchatchat** allows students to quickly share code and messages **without any account**, making it fast, simple, and safer to use in shared environments.

---

## ✨ Features

* 🚪 Join or create a room instantly (no registration)
* 👤 Optional username (stay anonymous if you want)
* ⚡ Real-time messaging with Socket.IO
* 💻 Code-friendly message display (preserves formatting)
* ⏱️ **Time-based messages** — messages are kept for **10 minutes**
* 👀 **Live visibility** — users already in the room see messages continuously
* 🔄 **Temporary history** — users who join **before messages expire** can still see them
* 🧹 **Auto-clear on exit/refresh** — messages disappear when you leave the room or refresh the page
* 🏷️ **Toggle room name display** — show or hide the room name on the chat page
* 🔒 No login = no account risk on public computers

---

## 🛠 Tech Stack

* **Frontend:** React + Vite
* **Backend:** Node.js + Express + Socket.IO
* **Realtime:** WebSocket (Socket.IO)

---

## 🚀 Getting Started

### 1️⃣ Clone the repository

```zsh
# clone repo
git clone https://github.com/yourname/chatchatchat.git
cd chatchatchat
```

---

### 2️⃣ Backend setup

```zsh
cd backend

# create environment file from example
cp .env.example .env

# install dependencies
npm install

# start backend server
npm run dev   # or npm run start (depending on package.json)
```

---

### 3️⃣ Frontend setup

```zsh
# open a new terminal
cd frontend

npm install
npm run dev
```

After starting the frontend, open the URL shown in the terminal (usually):

```
http://localhost:5173
```

---

## 🧭 How It Works

### 🟢 Joining a Room

* Enter a **room name**

  * Joining and creating a room use the same input
* (Optional) Enter a **username**
* Press **ENTER** or click **OK**

When you join a room:

* 👥 Users already in the room will **see all new messages in real time**
* 🕒 Messages sent in the last **10 minutes** are visible
* ❌ Messages older than 10 minutes are automatically removed

---

### 💬 Chat Behavior

* Messages are delivered in real time to everyone in the room
* Messages are **temporary**:

  * ⏱️ Each message lives for **10 minutes** after being sent
  * 🔄 If you **refresh the page** or **leave the room**, your local messages are cleared
  * 👀 If another user joins **before a message expires**, they will still see it

---

### 🏷️ Room Name Display

* The chat page includes a **toggle button** to:

  * ✅ Show the room name
  * ❌ Hide the room name

This is useful for:

* Projector or classroom display
* Reducing distraction
* Keeping the interface minimal

---

## 🎯 Use Cases

* University classrooms
* Coding workshops
* Quick code sharing
* Temporary discussions on shared/public computers

---

## 📌 Notes

* No authentication system by design
* Messages are **time-limited (10 minutes)** and **room-scoped**
* Refreshing or leaving a room clears your session
* Ideal for short-term and classroom usage

---


> Built to be **simple, fast, and safe** for shared environments 🚀

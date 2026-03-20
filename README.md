# WhatsApp Bulk Sender 💬

Send **personalized WhatsApp messages** to your contacts — each with a custom name — through a beautiful modern web interface.

Perfect for sending **Eid greetings**, **Ramadan wishes**, **holiday messages**, or any personalized bulk messages to your contacts.

<div align="center">

![Node.js](https://img.shields.io/badge/Node.js-20+-green?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8+-blue?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19+-blue?logo=react&logoColor=white)
![Express](https://img.shields.io/badge/Express-5.2+-000000?logo=express&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6.1+-646CFF?logo=vite&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue)
![WhatsApp](https://img.shields.io/badge/WhatsApp-Web-25D366?logo=whatsapp)

[![GitHub stars](https://img.shields.io/github/stars/rayl999/whatsapp-eid?style=social)](https://github.com/rayl999/whatsapp-eid/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/rayl999/whatsapp-eid?style=social)](https://github.com/rayl999/whatsapp-eid/network)
[![GitHub issues](https://img.shields.io/github/issues/rayl999/whatsapp-eid)](https://github.com/rayl999/whatsapp-eid/issues)

</div>

---

## ✨ Features

- 🔐 **QR Code Login** — Scan once, stay connected
- 👥 **Auto-Fetch Contacts** — Pulls all your WhatsApp conversations
- ✅ **Include/Exclude Toggle** — Click to include or skip contacts
- ✍️ **Custom Names** — Give each contact a personal name (nickname, title, etc.)
- 📝 **Message Template** — Write your message once, personalize with `{{name}}`
- 🧪 **Test Mode** — Send a test message before going bulk
- 🚀 **Bulk Send** — Send to everyone with random delays (anti-ban)
- 📊 **Live Progress** — Real-time progress bar and send log
- 📥📤 **Import/Export Excel** — Save your work, import it back later
- 🌙 **Dark WhatsApp Theme** — Looks and feels like WhatsApp

---

## 🚀 Quick Start

### 🐳 Docker (Recommended)

```bash
# Clone the repository
git clone https://github.com/rayl999/whatsapp-eid
cd whatsapp-eid

# Build and run with Docker Compose
docker-compose up -d

# Open in browser
http://localhost:3000
```

### ⚡ Local Development

```bash
# Clone & Install
git clone https://github.com/rayl999/whatsapp-eid
cd whatsapp-eid
npm install

# Run in development mode
npm run dev

# Or build and run production
npm run build
npm start
```

### 🌐 Access the Application

```bash
# Development: http://localhost:5173
# Production: http://localhost:3000
# Docker: http://localhost:3000
```

### 📋 Usage Steps

| Step | What to do |
|------|-----------|
| **1. Connect** | Scan the QR code with your WhatsApp |
| **2. Contacts** | Toggle who to include, type custom names |
| **3. Message** | Write your template using `{{name}}` |
| **4. Send** | Test first, then send to all! |

---

## 📱 How It Works

```
You scan QR → App connects to WhatsApp Web → Fetches your contacts
   → You pick who to message → Write a template → Send personalized messages
```

### Message Template Example

Template:
```
السلام عليكم {{name}}
كل عام وأنتم بخير
عيدكم مبارك
```

If the contact's custom name is **أبو محمد**, the message becomes:
```
السلام عليكم أبو محمد
كل عام وأنتم بخير
عيدكم مبارك
```

---

## 📂 Project Structure

```
whatsapp-eid/
├── 📁 src/                    # TypeScript + React application source
│   ├── 📁 server/             # Express.js backend with Socket.io
│   │   ├── 📄 index.ts        # Main server entry point
│   │   └── 📄 whatsappService.ts  # WhatsApp integration logic
│   ├── 📁 shared/             # Shared TypeScript types and utilities
│   ├── 📄 App.tsx             # Main React application component
│   ├── 📄 main.tsx            # React entry point
│   └── 📄 styles.css          # Global styles with responsive design
├── 📁 scripts/                # Legacy CLI utilities (advanced workflows)
│   ├── 📄 1-fetch-contacts.js
│   ├── 📄 2-send-messages.js
│   └── 📄 name-processor-ui.js
├── 📁 docs/                   # Supporting guides and documentation
├── 📁 legacy/                 # Archived pre-rewrite files
├── 📁 public/                 # Static assets and images
├── 📁 auth_sessions/          # WhatsApp session storage (auto-created)
├── 🐳 Dockerfile              # Multi-stage Docker build configuration
├── 🐳 docker-compose.yml      # Docker Compose orchestration
├── 📄 package.json            # Project dependencies and scripts
├── 📄 tsconfig.json           # TypeScript configuration
├── 📄 tsconfig.server.json     # Server-specific TypeScript config
├── 📄 vite.config.ts          # Vite build tool configuration
└── 📄 README.md               # This file
```

## 🛠️ Technology Stack

### **Backend**
- **Node.js 20+** - JavaScript runtime environment
- **Express 5.2+** - Fast, minimalist web framework
- **TypeScript 5.8+** - Type-safe JavaScript development
- **Socket.io 4.8+** - Real-time bidirectional communication
- **@whiskeysockets/baileys 7.0+** - WhatsApp Web API library

### **Frontend**
- **React 19+** - Modern UI library with hooks
- **TypeScript 5.8+** - Type-safe React development
- **Vite 6.1+** - Fast build tool and dev server
- **CSS3** - Custom responsive design with WhatsApp-like theme

### **Development Tools**
- **tsx** - TypeScript execution engine
- **Concurrently** - Run multiple npm scripts simultaneously
- **ESLint** (recommended) - Code linting and formatting

### **Deployment**
- **Docker** - Containerized deployment with multi-stage builds
- **Docker Compose** - Local development and production orchestration
- **Node.js Alpine** - Lightweight production runtime

### **Data Processing**
- **XLSX** - Excel file import/export functionality
- **QR Code** - QR code generation for WhatsApp authentication
- **Pino** - Structured logging for production debugging

---

## 🛡️ Anti-Ban Measures

- **Random delays**: 3–8 seconds between each message
- **No spam**: Only sends to contacts you've chatted with
- **Personal messages**: Each message is different (custom name)
- **Manual control**: You review everything before sending

---

## ⚠️ Important Notes

- This tool uses [Baileys](https://github.com/WhiskeySockets/Baileys) (unofficial WhatsApp Web API)
- Use responsibly — don't spam people
- WhatsApp may temporarily ban accounts that send too many messages too fast
- The `auth_session/` folder contains your login session — keep it private
- Names shown are **WhatsApp profile names** (not your phone contacts)

---

## 🔧 CLI Mode (Advanced)

If you prefer the command line over the web UI:

```bash
# Step 1: Fetch contacts to Excel
node 1-fetch-contacts.js

# Step 2: Edit contacts.xlsx — fill custom_name column

# Step 3: Send messages
node 2-send-messages.js
```

---

## 📋 Requirements

### **System Requirements**
- **Node.js** 20 or higher
- **npm** 8 or higher
- **Docker** & **Docker Compose** (for containerized deployment)

### **WhatsApp Requirements**
- A **WhatsApp account** with active conversations
- **WhatsApp Web** access (for QR code scanning)
- **Stable internet connection**

---

## 🔧 Development

### **Available Scripts**

```bash
# Development
npm run dev              # Start dev server with hot reload
npm run dev:server       # Server only with TypeScript watch
npm run dev:client       # Vite dev server only

# Building
npm run build            # Build both client and server
npm run build:client     # Build React frontend
npm run build:server     # Compile TypeScript server

# Production
npm start                # Start production server
npm run typecheck        # Type checking without emit

# CLI Tools (Advanced)
npm run fetch-contacts   # Fetch contacts via CLI
npm run send-messages    # Send messages via CLI
npm run process-names    # Process names via CLI
npm run name-ui          # Launch name processor UI
```

### **Environment Variables**

```bash
# Optional configuration
PORT=3000                # Server port (default: 3000)
NODE_ENV=production      # Environment mode
```

### **Docker Development**

```bash
# Build image
docker-compose build

# Start container
docker-compose up -d

# View logs
docker-compose logs -f app

# Stop container
docker-compose down

# Rebuild with cache clear
docker-compose build --no-cache
```

---

## 🤝 Contributing

1. Fork the repo
2. Create your feature branch (`git checkout -b feature/awesome`)
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

---

## 📄 License

MIT License — use it however you want.

---

<div align="center">

**Built with ❤️ by [Rayan Lubbad](https://github.com/rayl999)**

عيدكم مبارك 🌙

</div>

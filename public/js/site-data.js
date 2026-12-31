/* ============================================================================
   Centralized Site Data — Single Source of Truth for Pradyumn's Portfolio
   Edit this file to update text, contact info, socials, experience, skills,
   services, blog posts, or projects across the entire site.
   ============================================================================ */
window.SITE_DATA = {
  nav: [
    { label: "Home", path: "/" },
    { label: "Work", path: "/#reel" },
    { label: "Services", path: "/#services" },
    { label: "About", path: "/#about" },
    { label: "Blog", path: "/#muses" },
    { label: "Contact", path: "/#contact" },
  ],

  hero: {
    greeting: "Hey, I'm Pradyumn",
    title: "AI Engineer & Full-Stack Mobile Developer",
    subtitle:
      "I build production-grade AI systems and high-performance mobile apps — from LangGraph agentic workflows and RAG pipelines to Flutter apps shipped on the Play Store.",
    description:
      "B.Tech CSE graduate certified by Anthropic. I architect intelligent systems using LLMs, agentic orchestration, and semantic search — and ship them as polished cross-platform mobile and web experiences. Currently building AI-native products at AiToXr.",
    ctaPrimary: "View Projects",
    ctaSecondary: "Contact Me",
    badge: "★ Bloomi Live on Play Store · Anthropic Certified",
    roles: [
      "Agentic AI Engineer",
      "LLM Orchestration Engineer",
      "RAG Pipeline Developer",
      "Gen AI Engineer",
      "Mobile App Developer",
      "Full-Stack AI Developer",
    ],
  },

  about: {
    bio: "I'm an AI Engineer and Full-Stack Mobile Developer who specialises in turning cutting-edge AI research into real, shipped products. My core expertise spans Generative AI systems, Retrieval-Augmented Generation, and LangGraph-based agentic workflows — built on FastAPI backends and deployed with Docker. On the mobile side, I architect and ship production Flutter apps with Clean Architecture, real-time WebSocket features, secure payment integrations, and AI-powered assistants. I built Bloomi (live on the Google Play Store), built AI chatbot modules that reduced support queries by ~30%, implemented streaming inference that cut perceived latency by ~60%, and shipped CopyClip — a 7-feature productivity suite — independently to the Google Play Store. I hold Anthropic certification in AI fundamentals and production LLM systems, and a Full-Stack Generative & Agentic AI certification covering LangChain, LangGraph, MCP Servers, PyTorch, and Docker. I care about systems that actually work in production — not just demos.",
    experience: [
      { year: "Sep 2025 – Present", role: "Mobile App Developer", company: "AiToXr (Remote)" },
      { year: "Feb 2025 – Aug 2025", role: "Mobile App Developer Intern", company: "AiToXr (Remote)" },
      { year: "2025", role: "B.Tech CSE Graduate", company: "Chandigarh Engineering College, Mohali — 7.58 CGPA" },
    ],
    skills: [
      { name: "Python", level: 93, category: "AI/Backend" },
      { name: "LangGraph / LangChain", level: 90, category: "AI/Backend" },
      { name: "OpenAI / Gemini / Claude APIs", level: 91, category: "AI/Backend" },
      { name: "RAG Pipelines", level: 88, category: "AI/Backend" },
      { name: "Prompt Engineering", level: 87, category: "AI/Backend" },
      { name: "Hugging Face / Ollama", level: 82, category: "AI/Backend" },
      { name: "MCP Servers", level: 80, category: "AI/Backend" },
      { name: "FastAPI", level: 88, category: "AI/Backend" },
      { name: "Qdrant / ChromaDB / Pinecone", level: 84, category: "AI/Backend" },
      { name: "Redis / Async Queues", level: 82, category: "AI/Backend" },
      { name: "Docker", level: 83, category: "AI/Backend" },
      { name: "PyTorch / NumPy / Pandas", level: 78, category: "AI/Backend" },
      { name: "Flutter / Dart", level: 92, category: "Mobile" },
      { name: "Kotlin / Jetpack Compose", level: 83, category: "Mobile" },
      { name: "Bloc / Provider State Mgmt", level: 87, category: "Mobile" },
      { name: "Clean Architecture", level: 88, category: "Mobile" },
      { name: "WebSockets / Real-time", level: 85, category: "Mobile" },
      { name: "Razorpay / Payment Gateways", level: 82, category: "Mobile" },
      { name: "Firebase / Supabase", level: 84, category: "Mobile" },
      { name: "Google Play Store (Published)", level: 90, category: "Mobile" },
      { name: "Node.js / Express", level: 80, category: "Data" },
      { name: "MongoDB / PostgreSQL", level: 81, category: "Data" },
      { name: "Neo4j / Vector DBs", level: 76, category: "Data" },
      { name: "JWT / Auth Systems", level: 83, category: "Data" },
      { name: "GitHub Actions / CI/CD", level: 78, category: "Data" },
    ],
  },

  contact: {
    email: "technopradyumn@gmail.com",
    phone: "+91 94532 83619",
    phoneTel: "+919453283619",
    whatsapp: "919453283619",
    address: "Indra Nagar, Orai, Jalaun, UP, India",
  },

  socials: [
    { platform: "GitHub", url: "https://github.com/technopradyumn" },
    { platform: "LinkedIn", url: "https://www.linkedin.com/in/technopradyumn/" },
    { platform: "Email", url: "mailto:technopradyumn@gmail.com" },
  ],

  /* Exact display order: Bloomi → Lume → Resume IQ → CopyClip → Agentic AI → AiToXr → EV Station Map */
  projects: [
    {
      slug: "bloomi",
      featured: true,
      theme: { accent: "#22a06b", ink: "#c3f2dc", bg: "#071a12", card: "#103224" },
      title: "Bloomi",
      kind: "★ Main Project · Live on Google Play Store",
      year: "2026",
      role: "Creator · Full-Stack Mobile Developer",
      live: "https://play.google.com/store/apps/details?id=com.bloomi.app.bloomi",
      embed: false,
      summary:
        "Calm, all-in-one health & wellness app live on the Google Play Store — guided workouts with voice cues, food diary, water tracker, Google Fit sync, and body metrics.",
      story:
        "Bloomi is my flagship shipped product live on the Google Play Store. It brings daily steps, calories, macros, water intake, guided timed workouts with voice cues, heart rate/sleep/SpO2 overview (synced with Google Fit), and body metrics (Weight, Live BMI, Waist/Hip, WHR) into one calm, friendly interface.",
      problem:
        "Most wellness apps split nutrition, workouts, hydration, and body tracking across cluttered screens and separate subscriptions, making daily consistency feel overwhelming.",
      fix:
        "Designed and built a calm, cohesive Flutter experience around one daily dashboard: Home snapshot, Food Diary with macro budgets and 7-day calendar, quick-add Water Tracker, Guided Workouts with live move timers & voice cues, Health Overview synced via Google Fit, and a Body & Activity Profile.",
      result:
        "Live and published on the Google Play Store (com.bloomi.app.bloomi) with full end-to-end nutrition, hydration, workout, and health tracking.",
      process: null,
      gallery: [
        { src: "/assets/bloomi/screen-1.webp", alt: "Bloomi home dashboard: Your day, at a glance" },
        { src: "/assets/bloomi/screen-2.webp", alt: "Bloomi Food Diary with calorie and macro budget" },
        { src: "/assets/bloomi/screen-3.webp", alt: "Bloomi Water Tracker with quick-add glasses" },
        { src: "/assets/bloomi/screen-4.webp", alt: "Bloomi Guided Workouts categories and history" },
        { src: "/assets/bloomi/screen-5.webp", alt: "Bloomi Health Overview synced with Google Fit" },
        { src: "/assets/bloomi/screen-6.webp", alt: "Bloomi Profile with Weight, Live BMI, Waist & Hip" },
        { src: "/assets/bloomi/screen-7.webp", alt: "Bloomi live exercise player with voice cues" },
        { src: "/assets/bloomi/screen-8.webp", alt: "Bloomi warm-up guided moves with hold & rest timer" },
        { src: "/assets/bloomi/screen-9.webp", alt: "Bloomi warm-up routine checklist" },
      ],
      stack: ["Flutter", "Dart", "Google Play Store", "Google Fit Sync", "Guided Workouts", "Voice Cues", "Clean Architecture"],
    },
    {
      slug: "lume-video-backend",
      theme: { accent: "#4a94ff", ink: "#bfd8ff", bg: "#091321", card: "#12243e" },
      title: "Lume",
      kind: "Backend · Node.js video streaming API",
      year: "2026",
      role: "Backend Developer",
      live: "https://github.com/technopradyumn",
      embed: false,
      summary:
        "Production-ready Node.js video streaming backend with JWT auth, Cloudinary, watch history, and Mongoose aggregation pipelines.",
      story:
        "Lume is a production-grade video sharing backend built with Node.js, Express, and MongoDB, featuring secure JWT authentication, bcrypt password encryption, Cloudinary media storage, and rich social features.",
      problem:
        "Building complex social interaction layers (subscriptions, watch history, comments) with performant queries on MongoDB.",
      fix:
        "Engineered Mongoose aggregation pipelines for complex transformations and lookups, JWT + bcrypt for secure auth, and centralised error-handling middleware across all endpoints.",
      result:
        "Clean, maintainable REST API architecture supporting scalable media storage and social feeds.",
      process: null,
      stack: ["Node.js", "Express", "MongoDB", "JWT", "Cloudinary", "Mongoose", "REST API"],
    },
    {
      slug: "resume-iq",
      theme: { accent: "#6366f1", ink: "#c7d2fe", bg: "#0b1021", card: "#161f3b" },
      title: "Resume IQ",
      kind: "AI / SaaS · Intelligent resume analyzer & ATS scorer",
      year: "2026",
      role: "Full-Stack AI Engineer",
      live: "https://github.com/technopradyumn",
      embed: false,
      summary:
        "AI-powered resume analysis platform that scores ATS compatibility, matches job descriptions, and highlights actionable skill gaps.",
      story:
        "Resume IQ helps job seekers turn static resumes into role-targeted applications. It parses resumes, evaluates keyword alignment and impact clarity against target job descriptions, and delivers structured improvement feedback.",
      problem:
        "Candidates often get filtered out by ATS parsers without knowing which skills, keywords, or formatting issues caused the rejection.",
      fix:
        "Built an LLM-assisted scoring pipeline delivering instant ATS scores, skill-gap breakdowns, formatting checks, and concrete bullet-point rewrite suggestions.",
      result:
        "Clear, actionable resume scoring with keyword alignment, impact metrics, and role-fit breakdowns.",
      process: null,
      stack: ["Python", "LLMs", "FastAPI", "NLP", "ATS Scoring", "React"],
    },
    {
      slug: "copyclip",
      theme: { accent: "#f5c826", ink: "#fbeaad", bg: "#1c1604", card: "#362b08" },
      title: "CopyClip",
      kind: "Mobile · Published on Google Play Store",
      year: "2025",
      role: "Sole Developer",
      live: "https://github.com/technopradyumn",
      embed: false,
      summary:
        "Independently designed, built, and shipped a 7-feature offline-first productivity super-app to the Google Play Store.",
      story:
        "CopyClip integrates 7 tools into one cohesive offline-first suite: Clipboard Manager, Notes, Rich Text Editor, To-Do Lists, Expense Tracker, Journals, and Canvas — featuring Material Design 3, Hero animations, and multi-theme support.",
      problem:
        "Shipping 7 integrated tools as a single, cohesive, performant app — entirely solo — without any network dependency.",
      fix:
        "Built with Clean Architecture and Hive for zero-network-dependency persistence, paired with Python automation for bulk image processing and full ASO / Play Console management.",
      result:
        "Published independently to the Google Play Store and optimised for a low crash rate across devices.",
      process: null,
      stack: ["Flutter", "Dart", "Clean Architecture", "Hive", "Material Design 3", "Google Play Store"],
    },
    {
      slug: "agentic-ai-platform",
      theme: { accent: "#5978f8", ink: "#b8c7ff", bg: "#0a0f22", card: "#141f40" },
      title: "Agentic AI System",
      kind: "AI Systems · Multi-LLM stateful agent platform",
      year: "2026",
      role: "AI Systems Architect",
      live: "https://github.com/technopradyumn",
      embed: false,
      summary:
        "Multi-LLM stateful agent platform with RAG, MCP Servers, Ollama local inference, and provider-agnostic orchestration.",
      story:
        "A comprehensive agentic AI system built for production-grade multi-LLM orchestration. Stateful LangGraph agents with conditional branching, cycles, and persistent checkpoints execute autonomous multi-step tasks across OpenAI GPT and Google Gemini.",
      problem:
        "Designing a system that works equally well across OpenAI, Gemini, and local Ollama models without coupling business logic to a specific provider.",
      fix:
        "Built a provider-agnostic LLM router on top of LangGraph state machines, with Qdrant and ChromaDB RAG pipelines, MCP server tool-exposure, and Hugging Face / Ollama local inference — enabling seamless provider swaps without touching agent logic.",
      result:
        "Reduced hallucinations compared to prompt-only calls by grounding every generation in retrieved vector context.",
      process: null,
      stack: ["LangGraph", "RAG", "MCP Servers", "Ollama", "Qdrant", "ChromaDB", "OpenAI", "Gemini"],
    },
    {
      slug: "aitoxr-mobile-app",
      theme: { accent: "#45d369", ink: "#bef4cb", bg: "#08190e", card: "#11311c" },
      title: "AiToXr — Production Mobile App",
      kind: "Mobile · Real-time Flutter app at AiToXr",
      year: "2026",
      role: "Mobile App Developer",
      live: "https://github.com/technopradyumn",
      embed: false,
      summary:
        "Cross-platform Flutter app with real-time WebSocket chat, AES encryption, Razorpay payments, AI assistant, and FCM push.",
      story:
        "Led full mobile development at AiToXr — a production cross-platform Android & iOS application featuring encrypted real-time chat, payment processing, push notifications, and an integrated LLM assistant using GoRouter, Bloc/Cubit, and Supabase.",
      problem:
        "Shipping a real-time, AI-powered, payment-enabled production app across Android and iOS with minimal latency and zero compromise on security.",
      fix:
        "Architected the app with Clean Architecture + Bloc, WebSockets with AES message encryption/decryption, Razorpay payments, FCM push notifications, and streaming LLM responses profiled with Flutter DevTools.",
      result:
        "99.9% Razorpay success rate, +20% DAU & +15% re-engagement from FCM, ~30% fewer support queries, AI replies <2s with ~60% lower perceived latency, and 40–50% fewer frame drops.",
      process: null,
      stack: ["Flutter", "WebSocket", "AES Encryption", "Razorpay", "FCM", "LLM API", "Supabase", "Bloc"],
    },
    {
      slug: "ev-station-map",
      theme: { accent: "#7cc24a", ink: "#d1ebb9", bg: "#0f1809", card: "#1d2e11" },
      title: "EV Station Map",
      kind: "Mobile · Real-time Android locator app",
      year: "2023",
      role: "Android Developer",
      live: "https://github.com/technopradyumn",
      embed: false,
      summary:
        "Real-time EV station locator app with Google Maps API and precise geolocation tracking.",
      story:
        "An Android application built with Java and the Google Maps SDK that helps drivers locate nearby EV charging stations in real time with accurate distance calculations.",
      problem:
        "Delivering fast and accurate search results for nearby EV stations from live map data.",
      fix:
        "Optimised the geolocation and nearby-search pipeline using the Google Maps API for rapid station discovery and reliable tracking.",
      result:
        "Fast, accurate real-time EV charger discovery with live distance tracking.",
      process: null,
      stack: ["Android", "Java", "Google Maps API", "Geolocation", "REST APIs"],
    },
  ],

  services: [
    {
      id: "1",
      slug: "agentic-ai-development",
      title: "Agentic AI Development",
      description:
        "Autonomous AI agents with multi-step reasoning, tool-use, persistent checkpoints, and self-correction — powered by LangGraph.",
      features: [
        "LangGraph State Machine Workflows",
        "ReAct & Multi-Step Reasoning Agents",
        "MCP Server Tool Exposure",
        "Persistent Checkpoints & Memory",
        "OpenAI / Gemini / Claude / Ollama Support",
      ],
    },
    {
      id: "2",
      slug: "rag-llm-integration",
      title: "RAG & LLM Integration",
      description:
        "End-to-end Retrieval-Augmented Generation pipelines: semantic chunking, vector search, multi-model routing, and hallucination reduction.",
      features: [
        "Qdrant / ChromaDB / Pinecone Vector Search",
        "Semantic Chunking & Embedding Pipelines",
        "Multi-Model Routing (OpenAI / Gemini / Claude)",
        "Hybrid Search Strategies",
        "Context Window Optimisation",
      ],
    },
    {
      id: "3",
      slug: "flutter-mobile-development",
      title: "Flutter Mobile Development",
      description:
        "Production-grade cross-platform Android & iOS apps with Clean Architecture, real-time features, payment integration, and Play Store deployment.",
      features: [
        "Flutter / Dart (Android & iOS)",
        "Clean Architecture + Bloc",
        "Real-time WebSocket Chat",
        "Payment Gateway Integration (Razorpay)",
        "AI / LLM-Powered Features",
        "Google Play Store Publishing & ASO",
      ],
    },
    {
      id: "4",
      slug: "ai-backend-systems",
      title: "AI Backend & Data Engineering",
      description:
        "Scalable FastAPI backends with async Redis job queues, Docker containerisation, and cloud deployments purpose-built for AI workloads.",
      features: [
        "FastAPI Async Backends",
        "Redis RQ / Celery Job Queues",
        "Docker Containerisation",
        "MongoDB / PostgreSQL / Neo4j",
        "AWS / Cloud Deployment",
        "CI/CD with GitHub Actions",
      ],
    },
    {
      id: "5",
      slug: "api-integration",
      title: "API & Real-Time Systems",
      description:
        "RESTful and WebSocket APIs, JWT authentication, secure payment integrations, and event-driven architectures.",
      features: [
        "REST & WebSocket APIs",
        "JWT / Auth Systems",
        "Razorpay / Payment Gateways",
        "Firebase / Supabase",
        "Streaming Responses (LLM)",
        "Node.js / Express Backends",
      ],
    },
  ],

  blogPosts: [
    {
      id: "1",
      slug: "agentic-ai-react-langgraph",
      title: "From ReAct to LangGraph: Building Real Agentic AI Systems",
      excerpt:
        "How stateful agent graphs with conditional branching, persistent checkpoints, and tool-use enable genuine multi-step autonomous reasoning.",
      date: "Feb 20, 2025",
      readTime: "10 min read",
      category: "Agentic AI",
      imageUrl: "/assets/work/agentic-ai-platform.webp",
    },
    {
      id: "2",
      slug: "streaming-llm-mobile",
      title: "Cutting AI Latency by 60% with Streaming LLM Responses in Flutter",
      excerpt:
        "How implementing streaming response architecture in a production Flutter app transformed the AI assistant user experience.",
      date: "Jan 15, 2025",
      readTime: "7 min read",
      category: "Mobile AI",
      imageUrl: "/assets/work/aitoxr-mobile-app.webp",
    },
    {
      id: "3",
      slug: "multi-llm-provider-agnostic",
      title: "Multi-LLM Orchestration: Building Provider-Agnostic AI Systems",
      excerpt:
        "Dynamic routing across OpenAI, Gemini, Claude, and Ollama — and why locking into one provider is a production risk.",
      date: "Dec 10, 2024",
      readTime: "9 min read",
      category: "Gen AI",
      imageUrl: "/assets/work/multi-llm-blog.webp",
    },
    {
      id: "4",
      slug: "clean-architecture-flutter",
      title: "Why Clean Architecture Saved My Flutter App",
      excerpt:
        "How structuring a 7-feature production app with Clean Architecture + Hive made it maintainable, testable, and actually shippable.",
      date: "Nov 5, 2024",
      readTime: "6 min read",
      category: "Mobile",
      imageUrl: "/assets/work/copyclip.webp",
    },
  ],
};

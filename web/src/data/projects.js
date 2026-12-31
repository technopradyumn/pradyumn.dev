/* Exact display order requested:
   Bloomi → Lume → Resume IQ → CopyClip → Agentic AI System → AiToXr → EV Station Map */
export const PROJECTS = [
  {
    id: 'bloomi',
    slug: 'bloomi',
    featured: true,
    title: 'Bloomi',
    kind: '★ Main Project · Live on Google Play Store',
    year: '2026',
    role: 'Creator · Full-Stack Mobile Developer',
    liveUrl: 'https://play.google.com/store/apps/details?id=com.bloomi.app.bloomi',
    liveLabel: 'Google Play',
    banner: '/assets/projects/bloomi.webp',
    thumb: '/assets/work/bloomi.webp',
    theme: { accent: '#22a06b', ink: '#c3f2dc', bg: '#071a12', card: '#103224' },
    summary:
      'Calm, all-in-one health & wellness app live on the Google Play Store — guided workouts with voice cues, food diary, water tracker, Google Fit sync, and body metrics.',
    story:
      'Bloomi is my flagship shipped product live on the Google Play Store. It brings daily steps, calories, macros, water intake, guided timed workouts with voice cues, heart rate/sleep/SpO2 overview (synced with Google Fit), and body metrics (Weight, Live BMI, Waist/Hip, WHR) into one calm, friendly interface.',
    problem:
      'Most wellness apps split nutrition, workouts, hydration, and body tracking across cluttered screens and separate subscriptions, making daily consistency feel overwhelming.',
    solution:
      'Designed and built a calm, cohesive Flutter experience around one daily dashboard: Home snapshot, Food Diary with macro budgets and 7-day calendar, quick-add Water Tracker, Guided Workouts with live move timers & voice cues, Health Overview synced via Google Fit, and a Body & Activity Profile.',
    result:
      'Live and published on the Google Play Store (com.bloomi.app.bloomi) with full end-to-end nutrition, hydration, workout, and health tracking.',
    stack: ['Flutter', 'Dart', 'Google Play Store', 'Google Fit Sync', 'Guided Workouts', 'Voice Cues', 'Clean Architecture'],
    gallery: Array.from({ length: 9 }, (_, i) => ({
      src: `/assets/bloomi/screen-${i + 1}.webp`,
      alt: `Bloomi app screenshot ${i + 1}`,
    })),
  },
  {
    id: 'lume-video-backend',
    slug: 'lume-video-backend',
    featured: false,
    title: 'Lume',
    kind: 'Backend · Node.js video streaming API',
    year: '2026',
    role: 'Backend Developer',
    liveUrl: 'https://github.com/technopradyumn',
    liveLabel: 'GitHub',
    banner: '/assets/projects/lume-video-backend.webp',
    thumb: '/assets/work/lume-video-backend.webp',
    theme: { accent: '#4a94ff', ink: '#bfd8ff', bg: '#091321', card: '#12243e' },
    summary:
      'Production-ready Node.js video streaming backend with JWT auth, Cloudinary, watch history, and Mongoose aggregation pipelines.',
    story:
      'Lume is a production-grade video sharing backend built with Node.js, Express, and MongoDB, featuring secure JWT authentication, bcrypt password encryption, Cloudinary media storage, and rich social features.',
    problem:
      'Building complex social interaction layers (subscriptions, watch history, comments) with performant queries on MongoDB.',
    solution:
      'Engineered Mongoose aggregation pipelines for complex transformations and lookups, JWT + bcrypt for secure auth, and centralised error-handling middleware across all endpoints.',
    result:
      'Clean, maintainable REST API architecture supporting scalable media storage and social feeds.',
    stack: ['Node.js', 'Express', 'MongoDB', 'JWT', 'Cloudinary', 'Mongoose', 'REST API'],
  },
  {
    id: 'resume-iq',
    slug: 'resume-iq',
    featured: false,
    title: 'Resume IQ',
    kind: 'AI / SaaS · Intelligent resume analyzer & ATS scorer',
    year: '2026',
    role: 'Full-Stack AI Engineer',
    liveUrl: 'https://github.com/technopradyumn',
    liveLabel: 'GitHub',
    banner: '/assets/projects/resume-iq.webp',
    thumb: '/assets/work/resume-iq.webp',
    theme: { accent: '#6366f1', ink: '#c7d2fe', bg: '#0b1021', card: '#161f3b' },
    summary:
      'AI-powered resume analysis platform that scores ATS compatibility, matches job descriptions, and highlights actionable skill gaps.',
    story:
      'Resume IQ helps job seekers turn static resumes into role-targeted applications. It parses resumes, evaluates keyword alignment and impact clarity against target job descriptions, and delivers structured improvement feedback.',
    problem:
      'Candidates often get filtered out by ATS parsers without knowing which skills, keywords, or formatting issues caused the rejection.',
    solution:
      'Built an LLM-assisted scoring pipeline delivering instant ATS scores, skill-gap breakdowns, formatting checks, and concrete bullet-point rewrite suggestions.',
    result:
      'Clear, actionable resume scoring with keyword alignment, impact metrics, and role-fit breakdowns.',
    stack: ['Python', 'LLMs', 'FastAPI', 'NLP', 'ATS Scoring', 'React'],
  },
  {
    id: 'copyclip',
    slug: 'copyclip',
    featured: false,
    title: 'CopyClip',
    kind: 'Mobile · Published on Google Play Store',
    year: '2025',
    role: 'Sole Developer',
    liveUrl: 'https://github.com/technopradyumn',
    liveLabel: 'GitHub',
    banner: '/assets/projects/copyclip.webp',
    thumb: '/assets/work/copyclip.webp',
    theme: { accent: '#f5c826', ink: '#fbeaad', bg: '#1c1604', card: '#362b08' },
    summary:
      'Independently designed, built, and shipped a 7-feature offline-first productivity super-app to the Google Play Store.',
    story:
      'CopyClip integrates 7 tools into one cohesive offline-first suite: Clipboard Manager, Notes, Rich Text Editor, To-Do Lists, Expense Tracker, Journals, and Canvas — featuring Material Design 3, Hero animations, and multi-theme support.',
    problem:
      'Shipping 7 integrated tools as a single, cohesive, performant app — entirely solo — without any network dependency.',
    solution:
      'Built with Clean Architecture and Hive for zero-network-dependency persistence, paired with Python automation for bulk image processing and full ASO / Play Console management.',
    result:
      'Published independently to the Google Play Store and optimised for a low crash rate across devices.',
    stack: ['Flutter', 'Dart', 'Clean Architecture', 'Hive', 'Material Design 3', 'Google Play Store'],
  },
  {
    id: 'agentic-ai-platform',
    slug: 'agentic-ai-platform',
    featured: false,
    title: 'Agentic AI System',
    kind: 'AI Systems · Multi-LLM stateful agent platform',
    year: '2026',
    role: 'AI Systems Architect',
    liveUrl: 'https://github.com/technopradyumn',
    liveLabel: 'GitHub',
    banner: '/assets/projects/agentic-ai-platform.webp',
    thumb: '/assets/work/agentic-ai-platform.webp',
    theme: { accent: '#5978f8', ink: '#b8c7ff', bg: '#0a0f22', card: '#141f40' },
    summary:
      'Multi-LLM stateful agent platform with RAG, MCP Servers, Ollama local inference, and provider-agnostic orchestration.',
    story:
      'A comprehensive agentic AI system built for production-grade multi-LLM orchestration. Stateful LangGraph agents with conditional branching, cycles, and persistent checkpoints execute autonomous multi-step tasks across OpenAI GPT and Google Gemini.',
    problem:
      'Designing a system that works equally well across OpenAI, Gemini, and local Ollama models without coupling business logic to a specific provider.',
    solution:
      'Built a provider-agnostic LLM router on top of LangGraph state machines, with Qdrant and ChromaDB RAG pipelines, MCP server tool-exposure, and Hugging Face / Ollama local inference.',
    result:
      'Reduced hallucinations compared to prompt-only calls by grounding every generation in retrieved vector context.',
    stack: ['LangGraph', 'RAG', 'MCP Servers', 'Ollama', 'Qdrant', 'ChromaDB', 'OpenAI', 'Gemini'],
  },
  {
    id: 'aitoxr-mobile-app',
    slug: 'aitoxr-mobile-app',
    featured: false,
    title: 'AiToXr — Production Mobile App',
    kind: 'Mobile · Real-time Flutter app at AiToXr',
    year: '2026',
    role: 'Mobile App Developer',
    liveUrl: 'https://github.com/technopradyumn',
    liveLabel: 'GitHub',
    banner: '/assets/projects/aitoxr-mobile-app.webp',
    thumb: '/assets/work/aitoxr-mobile-app.webp',
    theme: { accent: '#45d369', ink: '#bef4cb', bg: '#08190e', card: '#11311c' },
    summary:
      'Cross-platform Flutter app with real-time WebSocket chat, AES encryption, Razorpay payments, AI assistant, and FCM push.',
    story:
      'Led full mobile development at AiToXr — a production cross-platform Android & iOS application featuring encrypted real-time chat, payment processing, push notifications, and an integrated LLM assistant using GoRouter, Bloc/Cubit, and Supabase.',
    problem:
      'Shipping a real-time, AI-powered, payment-enabled production app across Android and iOS with minimal latency and zero compromise on security.',
    solution:
      'Architected with Clean Architecture + Bloc, WebSockets with AES encryption, Razorpay payments, FCM push notifications, and streaming LLM responses.',
    result:
      '99.9% Razorpay success rate, +20% DAU & +15% re-engagement from FCM, ~30% fewer support queries, AI replies <2s with ~60% lower perceived latency.',
    stack: ['Flutter', 'WebSocket', 'AES Encryption', 'Razorpay', 'FCM', 'LLM API', 'Supabase', 'Bloc'],
  },
  {
    id: 'ev-station-map',
    slug: 'ev-station-map',
    featured: false,
    title: 'EV Station Map',
    kind: 'Mobile · Real-time Android locator app',
    year: '2023',
    role: 'Android Developer',
    liveUrl: 'https://github.com/technopradyumn',
    liveLabel: 'GitHub',
    banner: '/assets/projects/ev-station-map.webp',
    thumb: '/assets/work/ev-station-map.webp',
    theme: { accent: '#7cc24a', ink: '#d1ebb9', bg: '#0f1809', card: '#1d2e11' },
    summary:
      'Real-time EV station locator app with Google Maps API and precise geolocation tracking.',
    story:
      'An Android application built with Java and the Google Maps SDK that helps drivers locate nearby EV charging stations in real time with accurate distance calculations.',
    problem:
      'Delivering fast and accurate search results for nearby EV stations from live map data.',
    solution:
      'Optimised the geolocation and nearby-search pipeline using the Google Maps API for rapid station discovery and reliable tracking.',
    result: 'Fast, accurate real-time EV charger discovery with live distance tracking.',
    stack: ['Android', 'Java', 'Google Maps API', 'Geolocation', 'REST APIs'],
  },
];

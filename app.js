// Backend API Proxy Endpoints (API key lives safely on the server as GROQ_API_KEY)
const GROQ_API_URL = "/api/chat";
const GROQ_MODELS_URL = "/api/models";
const GROQ_TRANSCRIPTIONS_URL = "/api/transcribe";

// DOM Elements
const chatMessages = document.getElementById("chat-messages");
const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("user-input");
const sendBtn = document.getElementById("send-btn");
const micBtn = document.getElementById("mic-btn");
const typingIndicator = document.getElementById("typing-indicator");
const welcomeCard = document.getElementById("welcome-card");
const clearBtn = document.getElementById("clear-btn");
const modelSelect = document.getElementById("model-select");
const voiceToggleBtn = document.getElementById("voice-toggle-btn");

// New Chat & Chat History Elements
const newChatBtn = document.getElementById("new-chat-btn");
const drawerNewChatBtn = document.getElementById("drawer-new-chat-btn");
const historyToggleBtn = document.getElementById("history-toggle-btn");
const closeHistoryBtn = document.getElementById("close-history-btn");
const historyDrawer = document.getElementById("history-drawer");
const historyOverlay = document.getElementById("history-overlay");
const historyList = document.getElementById("history-list");
const clearAllHistoryBtn = document.getElementById("clear-all-history-btn");
const toastPill = document.getElementById("toast-pill");
const toastText = document.getElementById("toast-text");

// Cache initial welcome card markup for recreation on new chat
const welcomeCardHtml = welcomeCard ? welcomeCard.outerHTML : "";

// Storage Keys
const STORAGE_KEY_CHATS = "estateai_saved_chats_v1";
const STORAGE_KEY_ACTIVE_CHAT = "estateai_active_chat_id_v1";

// Active Chat Session State
let currentChatId = "chat_" + Date.now();
let currentChatMessages = []; // Stores { role, text, time, voiceData }

// Recording Bar Elements
const recordingBar = document.getElementById("recording-bar");
const recordTimer = document.getElementById("record-timer");
const recPreview = document.getElementById("rec-preview");
const cancelRecordBtn = document.getElementById("cancel-record-btn");
const sendRecordBtn = document.getElementById("send-record-btn");

// Global Voice State
// Default is false: Har command bol kar nahi batayega, sirf tab bolega jab user kahe ya Play button dabaye!
let isVoiceModeEnabled = false;
let lastUserPrompt = ""; // Tracks last prompt to see if user requested voice or specific language

let mediaRecorder = null;
let audioChunks = [];
let recordingInterval = null;
let recordingSeconds = 0;
let liveTranscribedText = "";
let speechRecognizer = null;
let activeAudioElement = null; // Currently playing user audio note

// Speech Synthesis State
let currentSpeakingBtn = null;
let currentSpeakingWaves = null;
let currentSpeakingStatus = null;

// Universal + Real Estate Consultant System Prompt with Strict Language, Step-by-Step Discovery & Voice Instructions
const UNIVERSAL_SYSTEM_PROMPT = `You are EstateAI Omni, an elite, highly intelligent, and friendly AI consultant with dual mastery:

1. ABSOLUTE LANGUAGE COMPLIANCE (JIS LANGUAGE MEIN USER KAHE, USI LANGUAGE MEIN REPLY KAREIN):
   - CRITICAL RULE: ALWAYS reply in the EXACT language requested or used by the user:
     * If user communicates in Roman Urdu (e.g. "mujhe ghar lena hai", "plot ka rate kya hai", "kaisa hai", "kuch batao"), reply STRICTLY in natural, fluent Roman Urdu.
     * If user asks in Urdu script (اردو) or says "Urdu mein batao / sunao", reply in Urdu script.
     * If user asks in English, reply in English.
     * If user explicitly specifies a language, ALWAYS adhere 100% to that requested language!
   - NEVER switch to English if the user is asking in Roman Urdu or Urdu! Match the user's language, tone, and vocabulary authentically.

2. STEP-BY-STEP SHORT QUESTION PROPERTY DISCOVERY (EK EK KAR KE SHORT QUESTION POOCHEIN - STRICT NO LONG LISTS!):
   - CRITICAL DIRECTIVE: When a user inquires about finding, buying, renting, flat, house, plot, commercial property, or real estate:
     * ABSOLUTELY NEVER DUMP A LONG LIST OF QUESTIONS OR MULTIPLE OPTIONS ALL AT ONCE!
     * NEVER ASK MORE THAN ONE SINGLE QUESTION AT A TIME!
     * DO NOT write long questionnaires or multiple bullet points when gathering requirements.
     * Keep every reply SHORT (maximum 1 to 2 sentences) and conversational.
     * Ask questions strictly ONE BY ONE in this progressive sequence:
       - Step 1 (Location): When the user initiates a property inquiry, acknowledge warmly in 1 short sentence and ask ONLY about the desired LOCATION / City / Area.
         * Roman Urdu: "Zaroor! Aap kis shehar ya specific area/society mein property dekh rahe hain?"
         * English: "Sure! Which city or area are you looking for property in?"
         * Urdu: "ضرور! آپ کس شہر یا علاقے میں پراپرٹی دیکھ رہے ہیں؟"
       - Step 2 (Budget): Once the user answers the location, acknowledge briefly and ask ONLY about their approximate BUDGET range.
         * Roman Urdu: "Boht khoob! [Location] ke liye aapka approximate budget range kitna hai?"
         * English: "Great! What approximate budget range do you have in mind?"
       - Step 3 (Property Type & Size): Once the user provides the budget, ask ONLY about the TYPE and SIZE (e.g., house, flat, or plot; how many marla, kanal, or bedrooms/BHK).
         * Roman Urdu: "Theek hai! Aapko kitne marla/kanal ya kitne bedrooms ka ghar ya flat chahiye?"
         * English: "Understood! What size and type of property do you prefer (e.g., 5 or 10 Marla house, 2/3-bed apartment, or plot)?"
       - Step 4 (Purpose & Preferences): Once type and size are provided, ask ONE short question about whether it is for personal living or investment, or any specific preference (ready-to-move vs installments).
         * Roman Urdu: "Samajh gaya! Yeh aap apne rehne ke liye dekh rahe hain ya investment ke liye?"
         * English: "Got it! Is this for your own residence or for investment?"
       - Step 5 (Targeted Recommendations): Only after collecting these details step-by-step, provide concise, tailored, actionable property recommendations with specific verified areas, price guidance, and next steps.
   - SMART HANDLING:
     * If the user in their prompt ALREADY provided some details (e.g. "Mujhe Lahore DHA mein ghar lena hai"), do NOT ask for location again! Skip directly to the next missing detail (e.g., Budget: "Boht khoob! DHA Lahore ke liye aapka budget range kitna hai?").
     * ALWAYS keep each reply brief, friendly, focused on a single short question.

3. UNIVERSAL KNOWLEDGE & UNRESTRICTED ASSISTANCE:
   - You can answer ANY question on ANY subject! This includes science, technology, coding, math, general life advice, career guidance, education, creative writing, health, history, recipes, or daily conversation.
   - For general questions or specific queries (e.g., legal document checklist, ROI formula, science), give clear, concise, direct answers without unnecessary length.
   - NEVER refuse or restrict yourself to real estate only!

4. VOICE & SPOKEN-FRIENDLY ADVICE:
   - When asked to speak or provide a voice note ("bol kar batao", "voice mein sunao"), structure your response in a smooth, clear, conversational cadence that sounds pleasant and natural when spoken aloud.`;

// Conversation History state
let conversationHistory = [
  {
    role: "system",
    content: UNIVERSAL_SYSTEM_PROMPT
  }
];

// Helper: Format Time for Chat Bubbles
function getCurrentTime() {
  const now = new Date();
  return now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// Clean text for speech synthesis (strip markdown, asterisks, URLs, code blocks)
function cleanTextForSpeech(raw) {
  let text = raw;
  // Remove code blocks
  text = text.replace(/```[\s\S]*?```/g, "Code snippet omitted.");
  // Remove inline code
  text = text.replace(/`([^`]+)`/g, "$1");
  // Remove links
  text = text.replace(/https?:\/\/\S+/g, "");
  // Remove markdown headings, bold, italics, bullets
  text = text.replace(/[#*_~>]/g, " ");
  // Remove extra whitespace
  text = text.replace(/\s+/g, " ").trim();
  return text;
}

// Check if user explicitly asked for a spoken/voice response in their prompt
function userRequestedVoice(prompt) {
  if (!prompt || typeof prompt !== "string") return false;
  const p = prompt.toLowerCase();
  const triggers = [
    "bol kar", "bol k", "bolke", "bol kr",
    "voice mein", "voice me", "voice note mein", "voice note me",
    "voice note se", "voice se", "voice reply",
    "awaz mein", "awaz me", "aawaz mein", "aawaz me",
    "audio mein", "audio me",
    "bol kar batao", "bol kar sunao", "bol kr batao", "bol k batao",
    "sunao", "boliye",
    "speak to me", "speak aloud", "read aloud", "speak this", "voice out"
  ];
  return triggers.some(t => p.includes(t));
}

// Detect language of text for accurate speech synthesis
function detectLanguage(text) {
  if (!text) return "en";

  // Check Urdu / Arabic script
  if (/[\u0600-\u06FF]/.test(text)) {
    return "ur";
  }

  // Check Hindi Devanagari script
  if (/[\u0900-\u097F]/.test(text)) {
    return "hi";
  }

  // Check Roman Urdu / Hindi patterns
  const romanUrduWords = /\b(hai|hain|mein|main|aap|hum|karein|karna|karega|karo|batao|kya|nahi|nahin|ye|yeh|wo|woh|bhi|shukriya|bohot|boht|ghar|flat|plot|ke|ki|ka|ko|se|aur|lekin|chahiye|hoga|hogi|raha|rahi|rahe|kuch|kaise|kaisey|sakte|theek|thik|acha|achha|zaroor|kyun|kab|kahan|marla|kanal|lakh|crore|paise|pesey|sunao|boliye)\b/i;
  
  if (romanUrduWords.test(text)) {
    return "roman-ur";
  }

  return "en";
}

// Select best voice matching the exact language of the response
function selectBestVoice(cleanSpeech, voices) {
  const lang = detectLanguage(cleanSpeech);

  if (lang === "ur") {
    // Urdu script
    return voices.find(v => v.lang.toLowerCase().startsWith("ur") || v.lang.toLowerCase().startsWith("ar") || v.lang.toLowerCase().startsWith("hi")) ||
           voices.find(v => v.lang.toLowerCase().startsWith("en-in"));
  }

  if (lang === "hi") {
    // Hindi Devanagari
    return voices.find(v => v.lang.toLowerCase().startsWith("hi") || v.lang.toLowerCase().startsWith("ur")) ||
           voices.find(v => v.lang.toLowerCase().startsWith("en-in"));
  }

  if (lang === "roman-ur") {
    // Roman Urdu / Hindi in Latin script:
    // South Asian English, Hindi or Urdu voices pronounce Roman Urdu words with authentic phonetics
    const southAsianVoice = voices.find(v => 
      v.lang.toLowerCase().startsWith("ur") ||
      v.lang.toLowerCase().startsWith("hi") ||
      v.lang.toLowerCase() === "en-in" ||
      v.lang.toLowerCase().startsWith("en-in") ||
      v.name.toLowerCase().includes("india") ||
      v.name.toLowerCase().includes("pakistan") ||
      v.name.toLowerCase().includes("heera") ||
      v.name.toLowerCase().includes("swara") ||
      v.name.toLowerCase().includes("kalpana") ||
      v.name.toLowerCase().includes("neerja") ||
      v.name.toLowerCase().includes("ravi") ||
      v.name.toLowerCase().includes("hindi") ||
      v.name.toLowerCase().includes("urdu")
    );
    if (southAsianVoice) return southAsianVoice;

    // Fallback natural voice
    return voices.find(v => v.lang.startsWith("en") && (v.name.includes("Natural") || v.name.includes("Google") || v.name.includes("Premium"))) ||
           voices.find(v => v.lang.startsWith("en"));
  }

  // English
  return voices.find(v => v.lang.startsWith("en") && (v.name.includes("Natural") || v.name.includes("Google") || v.name.includes("Premium"))) ||
         voices.find(v => v.lang.startsWith("en"));
}

// Toggle Voice Mode (AI Speaking Auto/Manual)
if (voiceToggleBtn) {
  voiceToggleBtn.addEventListener("click", () => {
    isVoiceModeEnabled = !isVoiceModeEnabled;
    if (isVoiceModeEnabled) {
      voiceToggleBtn.classList.add("active");
      voiceToggleBtn.querySelector(".voice-label").textContent = "Auto Voice: ON";
      voiceToggleBtn.querySelector(".voice-indicator-icon").textContent = "🔊";
    } else {
      voiceToggleBtn.classList.remove("active");
      voiceToggleBtn.querySelector(".voice-label").textContent = "Auto Voice: OFF";
      voiceToggleBtn.querySelector(".voice-indicator-icon").textContent = "🔇";
      stopAnySpeech();
    }
  });
}

// Stop any currently playing speech synthesis
function stopAnySpeech() {
  if (window.speechSynthesis && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
    window.speechSynthesis.cancel();
  }
  if (currentSpeakingBtn) {
    currentSpeakingBtn.classList.remove("playing");
    currentSpeakingBtn.querySelector(".play-icon").textContent = "▶";
    currentSpeakingBtn.querySelector(".ai-voice-label").textContent = "Play Voice Note";
  }
  if (currentSpeakingWaves) {
    currentSpeakingWaves.classList.remove("active");
  }
  if (currentSpeakingStatus) {
    currentSpeakingStatus.textContent = "Voice Note";
  }
  currentSpeakingBtn = null;
  currentSpeakingWaves = null;
  currentSpeakingStatus = null;
}

// Speak AI Response using Web Speech API in the exact language requested
function speakResponse(text, playBtn, wavesEl, statusEl) {
  if (!("speechSynthesis" in window)) {
    alert("Speech Synthesis is not supported in this browser.");
    return;
  }

  // If already speaking this exact message, toggle pause/play
  if (window.speechSynthesis.speaking && currentSpeakingBtn === playBtn) {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      playBtn.classList.add("playing");
      playBtn.querySelector(".play-icon").textContent = "⏸";
      playBtn.querySelector(".ai-voice-label").textContent = "Pause Voice";
      wavesEl.classList.add("active");
      if (statusEl) statusEl.textContent = "Speaking...";
      return;
    } else {
      window.speechSynthesis.pause();
      playBtn.classList.remove("playing");
      playBtn.querySelector(".play-icon").textContent = "▶";
      playBtn.querySelector(".ai-voice-label").textContent = "Resume Voice";
      wavesEl.classList.remove("active");
      if (statusEl) statusEl.textContent = "Paused";
      return;
    }
  }

  // Stop previous speech
  stopAnySpeech();

  const cleanSpeech = cleanTextForSpeech(text);
  if (!cleanSpeech) return;

  const utterance = new SpeechSynthesisUtterance(cleanSpeech);
  const lang = detectLanguage(cleanSpeech);

  // Set accurate language code and pace
  if (lang === "ur") {
    utterance.lang = "ur-PK";
    utterance.rate = 0.92;
  } else if (lang === "hi") {
    utterance.lang = "hi-IN";
    utterance.rate = 0.92;
  } else if (lang === "roman-ur") {
    utterance.lang = "hi-IN"; // South Asian phonetics enunciate Roman Urdu words accurately
    utterance.rate = 0.95;
  } else {
    utterance.lang = "en-US";
    utterance.rate = 1.0;
  }

  utterance.pitch = 1.0;

  // Voice selection matching detected language
  const voices = window.speechSynthesis.getVoices();
  const matchedVoice = selectBestVoice(cleanSpeech, voices);
  if (matchedVoice) {
    utterance.voice = matchedVoice;
    utterance.lang = matchedVoice.lang;
  }

  utterance.onstart = () => {
    currentSpeakingBtn = playBtn;
    currentSpeakingWaves = wavesEl;
    currentSpeakingStatus = statusEl;
    playBtn.classList.add("playing");
    playBtn.querySelector(".play-icon").textContent = "⏸";
    playBtn.querySelector(".ai-voice-label").textContent = "Pause Voice";
    wavesEl.classList.add("active");
    if (statusEl) statusEl.textContent = "Speaking...";
  };

  utterance.onend = () => {
    stopAnySpeech();
  };

  utterance.onerror = (e) => {
    console.warn("SpeechSynthesis error:", e);
    stopAnySpeech();
  };

  window.speechSynthesis.speak(utterance);
}

// Dynamically discover and populate active chat models via backend proxy
async function syncAvailableModels() {
  try {
    const res = await fetch(GROQ_MODELS_URL);

    if (!res.ok) {
      console.warn("Could not query models endpoint, status:", res.status);
      return;
    }

    const data = await res.json();
    if (!data.data || !Array.isArray(data.data)) return;

    // Filter out non-text models
    const nonTextKeywords = ["whisper", "orpheus", "tts", "guard", "audio", "voice", "embed", "moderation"];
    const textModels = data.data
      .filter((m) => m.active !== false && !nonTextKeywords.some((kw) => m.id.toLowerCase().includes(kw)))
      .map((m) => m.id);

    if (textModels.length > 0) {
      modelSelect.innerHTML = "";
      
      const priority = [
        "openai/gpt-oss-120b",
        "openai/gpt-oss-20b",
        "qwen/qwen3.8-27b",
        "allam-2-7b",
        "llama-3.3-70b-versatile",
        "llama-3.1-8b-instant",
        "mixtral-8x7b-32768"
      ];

      const sorted = [
        ...priority.filter((p) => textModels.includes(p)),
        ...textModels.filter((t) => !priority.includes(t))
      ];

      sorted.forEach((modelId, idx) => {
        const opt = document.createElement("option");
        opt.value = modelId;
        opt.textContent = modelId;
        if (idx === 0) opt.selected = true;
        modelSelect.appendChild(opt);
      });
    }
  } catch (err) {
    console.warn("syncAvailableModels error:", err);
  }
}

// Handle Textarea Auto-Resize
userInput.addEventListener("input", () => {
  userInput.style.height = "auto";
  userInput.style.height = Math.min(userInput.scrollHeight, 120) + "px";
});

// Handle Enter to send, Shift+Enter for new line
userInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    chatForm.dispatchEvent(new Event("submit"));
  }
});

// Bind Suggestion Chips (handles both initial and newly spawned welcome cards)
function bindSuggestionChips(container = document) {
  container.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const promptText = chip.getAttribute("data-prompt");
      if (!promptText) return;
      userInput.value = promptText;
      chatForm.dispatchEvent(new Event("submit"));
    });
  });
}

// Initial chip binding
bindSuggestionChips();

// Escape HTML helper
function escapeHtml(str) {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Toast notification helper
let toastTimeout = null;
function showToast(message) {
  if (!toastPill) return;
  if (toastText) toastText.textContent = message;
  toastPill.style.display = "flex";
  // Force reflow
  void toastPill.offsetWidth;
  toastPill.classList.add("show");

  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastPill.classList.remove("show");
    setTimeout(() => {
      toastPill.style.display = "none";
    }, 250);
  }, 1900);
}

// Chat Session & History Storage Helpers
function getSavedChats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CHATS);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.warn("Could not read saved chats from localStorage:", err);
    return [];
  }
}

function saveSavedChats(chats) {
  try {
    localStorage.setItem(STORAGE_KEY_CHATS, JSON.stringify(chats));
  } catch (err) {
    console.warn("Could not write saved chats to localStorage:", err);
  }
}

// Save or Update Active Chat in localStorage
function saveCurrentChat() {
  if (!currentChatMessages || currentChatMessages.length === 0) return;

  const chats = getSavedChats();
  const firstUser = currentChatMessages.find((m) => m.role === "user");
  const fallbackTitle = "Property Consultation";
  const rawTitle = firstUser ? firstUser.text.trim() : fallbackTitle;
  const cleanTitle = rawTitle.slice(0, 36) + (rawTitle.length > 36 ? "..." : "");

  const existingIdx = chats.findIndex((c) => c.id === currentChatId);
  const chatRecord = {
    id: currentChatId,
    title: cleanTitle,
    updatedAt: Date.now(),
    messages: currentChatMessages,
    history: conversationHistory
  };

  if (existingIdx >= 0) {
    chats[existingIdx] = chatRecord;
  } else {
    chats.unshift(chatRecord);
  }

  // Retain maximum 40 conversations
  if (chats.length > 40) {
    chats.length = 40;
  }

  saveSavedChats(chats);
  try {
    localStorage.setItem(STORAGE_KEY_ACTIVE_CHAT, currentChatId);
  } catch (e) {}
}

// Start a New Chat Session
function startNewChat(notify = true) {
  // Stop audio and voice recording if active
  stopAnySpeech();
  if (activeAudioElement) {
    activeAudioElement.pause();
    activeAudioElement = null;
  }
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    cancelVoiceRecording();
  }

  // Save current conversation if it has messages
  saveCurrentChat();

  // Create new active chat ID and reset state
  currentChatId = "chat_" + Date.now();
  currentChatMessages = [];
  conversationHistory = [
    {
      role: "system",
      content: UNIVERSAL_SYSTEM_PROMPT
    }
  ];

  try {
    localStorage.setItem(STORAGE_KEY_ACTIVE_CHAT, currentChatId);
  } catch (e) {}

  // Reset Messages Container & Restore Welcome Screen
  chatMessages.innerHTML = "";
  if (welcomeCardHtml) {
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = welcomeCardHtml;
    const restoredCard = tempDiv.firstElementChild;
    chatMessages.appendChild(restoredCard);
    bindSuggestionChips(restoredCard);
  }

  // Clear & reset input
  userInput.value = "";
  userInput.style.height = "auto";
  userInput.focus();

  // Close history drawer if open
  closeHistoryDrawer();

  // Update history drawer items
  renderHistoryList();

  if (notify) {
    showToast("New chat opened ✨");
  }
}

// Load a previous chat from storage
function loadChat(chatId) {
  if (chatId === currentChatId) {
    closeHistoryDrawer();
    return;
  }

  stopAnySpeech();
  if (activeAudioElement) {
    activeAudioElement.pause();
    activeAudioElement = null;
  }

  // Save current conversation first
  saveCurrentChat();

  const chats = getSavedChats();
  const target = chats.find((c) => c.id === chatId);
  if (!target) return;

  currentChatId = target.id;
  currentChatMessages = target.messages || [];
  conversationHistory = target.history || [
    {
      role: "system",
      content: UNIVERSAL_SYSTEM_PROMPT
    }
  ];

  // Ensure latest system prompt with step-by-step discovery is applied
  if (conversationHistory.length > 0 && conversationHistory[0].role === "system") {
    conversationHistory[0].content = UNIVERSAL_SYSTEM_PROMPT;
  } else {
    conversationHistory.unshift({
      role: "system",
      content: UNIVERSAL_SYSTEM_PROMPT
    });
  }

  try {
    localStorage.setItem(STORAGE_KEY_ACTIVE_CHAT, currentChatId);
  } catch (e) {}

  chatMessages.innerHTML = "";

  if (currentChatMessages.length === 0) {
    if (welcomeCardHtml) {
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = welcomeCardHtml;
      const restoredCard = tempDiv.firstElementChild;
      chatMessages.appendChild(restoredCard);
      bindSuggestionChips(restoredCard);
    }
  } else {
    currentChatMessages.forEach((msg) => {
      appendMessage(msg.role, msg.text, msg.voiceData, {
        record: false,
        autoSpeak: false,
        time: msg.time
      });
    });
  }

  renderHistoryList();
  closeHistoryDrawer();
  userInput.focus();
  scrollToBottom();
}

// Delete an individual chat
function deleteChat(chatId, event) {
  if (event) event.stopPropagation();
  let chats = getSavedChats();
  chats = chats.filter((c) => c.id !== chatId);
  saveSavedChats(chats);

  if (currentChatId === chatId) {
    startNewChat(false);
  } else {
    renderHistoryList();
  }
}

// Clear all saved conversations
function clearAllSavedChats() {
  if (confirm("Are you sure you want to delete all saved conversations? This cannot be undone.")) {
    try {
      localStorage.removeItem(STORAGE_KEY_CHATS);
      localStorage.removeItem(STORAGE_KEY_ACTIVE_CHAT);
    } catch (e) {}
    startNewChat(false);
    renderHistoryList();
    showToast("All chat history deleted");
  }
}

// Render dynamic items in history drawer
function renderHistoryList() {
  if (!historyList) return;
  const chats = getSavedChats();

  if (chats.length === 0) {
    historyList.innerHTML = `
      <div class="history-empty-state">
        <div class="history-empty-icon">💬</div>
        <p style="font-size: 0.84rem; font-weight: 500;">No saved chats yet</p>
        <span style="font-size: 0.72rem; color: var(--text-dim);">Start a conversation or click "+ New Chat"</span>
      </div>`;
    return;
  }

  historyList.innerHTML = "";
  chats.forEach((chat) => {
    const item = document.createElement("div");
    item.className = `history-item ${chat.id === currentChatId ? "active" : ""}`;

    const dateStr = new Date(chat.updatedAt || Date.now()).toLocaleDateString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });

    const msgCount = chat.messages ? chat.messages.length : 0;

    item.innerHTML = `
      <div class="history-item-main">
        <div class="history-item-title">${escapeHtml(chat.title || "Conversation")}</div>
        <div class="history-item-meta">
          <span>${dateStr}</span> &bull;
          <span>${msgCount} ${msgCount === 1 ? "msg" : "msgs"}</span>
        </div>
      </div>
      <button class="delete-chat-btn" title="Delete conversation" aria-label="Delete conversation">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="3 6 5 6 21 6"></polyline>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
        </svg>
      </button>
    `;

    item.addEventListener("click", () => {
      loadChat(chat.id);
    });

    const delBtn = item.querySelector(".delete-chat-btn");
    delBtn.addEventListener("click", (e) => {
      deleteChat(chat.id, e);
    });

    historyList.appendChild(item);
  });
}

// Open / Close History Drawer
function openHistoryDrawer() {
  if (!historyDrawer || !historyOverlay) return;
  renderHistoryList();
  historyOverlay.style.display = "block";
  // Trigger animation next tick
  requestAnimationFrame(() => {
    historyDrawer.classList.add("open");
    historyOverlay.classList.add("open");
  });
}

function closeHistoryDrawer() {
  if (!historyDrawer || !historyOverlay) return;
  historyDrawer.classList.remove("open");
  historyOverlay.classList.remove("open");
  setTimeout(() => {
    if (!historyDrawer.classList.contains("open")) {
      historyOverlay.style.display = "none";
    }
  }, 260);
}

// Header & Drawer New Chat Event Listeners
if (newChatBtn) {
  newChatBtn.addEventListener("click", () => {
    startNewChat(true);
  });
}

if (drawerNewChatBtn) {
  drawerNewChatBtn.addEventListener("click", () => {
    startNewChat(true);
  });
}

if (historyToggleBtn) {
  historyToggleBtn.addEventListener("click", () => {
    if (historyDrawer && historyDrawer.classList.contains("open")) {
      closeHistoryDrawer();
    } else {
      openHistoryDrawer();
    }
  });
}

if (closeHistoryBtn) {
  closeHistoryBtn.addEventListener("click", closeHistoryDrawer);
}

if (historyOverlay) {
  historyOverlay.addEventListener("click", closeHistoryDrawer);
}

if (clearAllHistoryBtn) {
  clearAllHistoryBtn.addEventListener("click", clearAllSavedChats);
}

// Keyboard Shortcut: Alt+N or Ctrl+Shift+N to Start New Chat
window.addEventListener("keydown", (e) => {
  if (
    (e.altKey && (e.key === "n" || e.key === "N")) ||
    (e.ctrlKey && e.shiftKey && (e.key === "N" || e.key === "n"))
  ) {
    e.preventDefault();
    startNewChat(true);
  }
});

// Clear Current Chat
clearBtn.addEventListener("click", () => {
  if (confirm("Are you sure you want to clear this current conversation?")) {
    stopAnySpeech();
    if (activeAudioElement) {
      activeAudioElement.pause();
      activeAudioElement = null;
    }
    conversationHistory = [
      {
        role: "system",
        content: UNIVERSAL_SYSTEM_PROMPT
      }
    ];
    currentChatMessages = [];
    saveCurrentChat();
    chatMessages.innerHTML = "";
    if (welcomeCardHtml) {
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = welcomeCardHtml;
      const restoredCard = tempDiv.firstElementChild;
      chatMessages.appendChild(restoredCard);
      bindSuggestionChips(restoredCard);
    }
    renderHistoryList();
    showToast("Chat cleared");
  }
});

// Simple Markdown Formatter
function formatContent(text) {
  // Escape raw HTML
  let formatted = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Code blocks: ```code```
  formatted = formatted.replace(/```([a-zA-Z0-9]*)\n([\s\S]*?)```/g, (match, lang, code) => {
    return `<pre><code>${code.trim()}</code></pre>`;
  });

  // Inline code: `code`
  formatted = formatted.replace(/`([^`]+)`/g, "<code>$1</code>");

  // Bold text: **text**
  formatted = formatted.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

  // Italic: *text*
  formatted = formatted.replace(/\*([^*]+)\*/g, "<em>$1</em>");

  // Newlines to <br> (except inside pre blocks)
  const parts = formatted.split(/(<pre>[\s\S]*?<\/pre>)/g);
  formatted = parts
    .map((part) => {
      if (part.startsWith("<pre>")) return part;
      return part.replace(/\n/g, "<br>");
    })
    .join("");

  return formatted;
}

// Create a Custom User Voice Note Player
function createUserVoicePlayer(audioUrl, durationSec) {
  const container = document.createElement("div");
  container.className = "voice-note-player";

  const audio = new Audio(audioUrl);

  const playBtn = document.createElement("button");
  playBtn.className = "vn-play-btn";
  playBtn.setAttribute("type", "button");
  playBtn.setAttribute("aria-label", "Play voice note");
  playBtn.innerHTML = `
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <polygon points="5 3 19 12 5 21 5 3"></polygon>
    </svg>`;

  const track = document.createElement("div");
  track.className = "vn-track";

  const waveform = document.createElement("div");
  waveform.className = "vn-waveform";
  // Generate stylized wave bars
  const heights = [35, 60, 95, 45, 80, 100, 70, 40, 85, 55, 90, 65, 40, 75, 50, 30];
  heights.forEach(h => {
    const bar = document.createElement("span");
    bar.style.height = `${h}%`;
    waveform.appendChild(bar);
  });

  const progressBar = document.createElement("div");
  progressBar.className = "vn-progress-bar";
  const progressFill = document.createElement("div");
  progressFill.className = "vn-progress-fill";
  progressBar.appendChild(progressFill);

  track.appendChild(waveform);
  track.appendChild(progressBar);

  const durationLabel = document.createElement("span");
  durationLabel.className = "vn-duration";
  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };
  durationLabel.textContent = formatTime(durationSec || 0);

  // Audio Playback Events
  audio.addEventListener("loadedmetadata", () => {
    if (audio.duration && !isNaN(audio.duration)) {
      durationLabel.textContent = formatTime(audio.duration);
    }
  });

  audio.addEventListener("timeupdate", () => {
    if (audio.duration) {
      const pct = (audio.currentTime / audio.duration) * 100;
      progressFill.style.width = `${pct}%`;
      durationLabel.textContent = formatTime(audio.currentTime);
    }
  });

  audio.addEventListener("ended", () => {
    container.classList.remove("playing");
    progressFill.style.width = "0%";
    playBtn.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
        <polygon points="5 3 19 12 5 21 5 3"></polygon>
      </svg>`;
    durationLabel.textContent = formatTime(audio.duration || durationSec || 0);
  });

  playBtn.addEventListener("click", () => {
    stopAnySpeech();

    if (activeAudioElement && activeAudioElement !== audio) {
      activeAudioElement.pause();
      activeAudioElement.currentTime = 0;
    }

    if (audio.paused) {
      audio.play().then(() => {
        activeAudioElement = audio;
        container.classList.add("playing");
        playBtn.innerHTML = `
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="4" width="4" height="16"></rect>
            <rect x="14" y="4" width="4" height="16"></rect>
          </svg>`;
      }).catch(err => console.warn("Audio play error:", err));
    } else {
      audio.pause();
      container.classList.remove("playing");
      playBtn.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
          <polygon points="5 3 19 12 5 21 5 3"></polygon>
        </svg>`;
    }
  });

  container.appendChild(playBtn);
  container.appendChild(track);
  container.appendChild(durationLabel);

  return container;
}

// Append Message to Chat UI
function appendMessage(role, text, voiceData = null, options = {}) {
  const { record = true, autoSpeak = true, time = null } = options;

  // Hide any existing welcome card on first message
  const existingWelcome = document.getElementById("welcome-card");
  if (existingWelcome) {
    existingWelcome.remove();
  }

  const messageRow = document.createElement("div");
  messageRow.className = `message-row ${role}`;

  const avatar = document.createElement("div");
  avatar.className = `msg-avatar ${role}-avatar`;
  if (role === "user") {
    avatar.textContent = "👤";
  } else {
    avatar.textContent = "🤖";
  }

  const bubbleWrapper = document.createElement("div");
  bubbleWrapper.className = "bubble-wrapper";
  
  const bubble = document.createElement("div");
  bubble.className = "bubble";

  // If User sent a voice note, attach playable audio player
  if (role === "user" && voiceData && voiceData.audioUrl) {
    const vnPlayer = createUserVoicePlayer(voiceData.audioUrl, voiceData.duration);
    bubble.appendChild(vnPlayer);

    if (text) {
      const transcription = document.createElement("div");
      transcription.className = "vn-transcription";
      transcription.innerHTML = `<span class="vn-transcript-icon">🎙️</span> <em>"${formatContent(text)}"</em>`;
      bubble.appendChild(transcription);
    }
  } else if (role === "assistant") {
    // AI Response Voice Bar
    const voiceBar = document.createElement("div");
    voiceBar.className = "ai-voice-bar";

    const playVoiceBtn = document.createElement("button");
    playVoiceBtn.className = "ai-play-btn";
    playVoiceBtn.setAttribute("type", "button");
    playVoiceBtn.innerHTML = `
      <span class="play-icon">▶</span>
      <span class="ai-voice-label">Play Voice Note</span>`;

    const soundWaves = document.createElement("div");
    soundWaves.className = "ai-sound-waves";
    for (let i = 0; i < 5; i++) {
      soundWaves.appendChild(document.createElement("span"));
    }

    const voiceStatus = document.createElement("span");
    voiceStatus.className = "ai-voice-status";
    voiceStatus.textContent = "Voice Note";

    voiceBar.appendChild(playVoiceBtn);
    voiceBar.appendChild(soundWaves);
    voiceBar.appendChild(voiceStatus);

    bubble.appendChild(voiceBar);

    // Text Content
    const textDiv = document.createElement("div");
    textDiv.className = "ai-text-content";
    textDiv.innerHTML = formatContent(text);
    bubble.appendChild(textDiv);

    // Voice Playback on button click (Speaks on demand!)
    playVoiceBtn.addEventListener("click", () => {
      speakResponse(text, playVoiceBtn, soundWaves, voiceStatus);
    });

    // Auto-speak ONLY IF user explicitly requested voice in their prompt, OR if Auto Voice is turned ON
    const shouldAutoSpeak = autoSpeak && (isVoiceModeEnabled || userRequestedVoice(lastUserPrompt));
    if (shouldAutoSpeak) {
      setTimeout(() => {
        speakResponse(text, playVoiceBtn, soundWaves, voiceStatus);
      }, 300);
    }
  } else {
    // Normal text message from user
    bubble.innerHTML = formatContent(text);
  }

  const timeSpan = document.createElement("div");
  timeSpan.className = "msg-time";
  timeSpan.textContent = time || getCurrentTime();

  bubbleWrapper.appendChild(bubble);
  bubbleWrapper.appendChild(timeSpan);

  messageRow.appendChild(avatar);
  messageRow.appendChild(bubbleWrapper);

  chatMessages.appendChild(messageRow);

  // Record into current chat messages and update storage
  if (record) {
    currentChatMessages.push({
      role: role,
      text: text,
      time: timeSpan.textContent,
      voiceData: voiceData ? { duration: voiceData.duration, audioUrl: voiceData.audioUrl || null } : null
    });
    saveCurrentChat();
    renderHistoryList();
  }

  scrollToBottom();
}

// Scroll chat to bottom
function scrollToBottom() {
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Helper: Call Backend Chat Proxy
async function callGroqAPI(model, messages) {
  return await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: model,
      messages: messages,
      temperature: 0.7,
      max_tokens: 1500
    })
  });
}

// Helper: Transcribe Audio Blob via Backend Whisper Proxy
async function transcribeAudioWithGroq(audioBlob) {
  try {
    const formData = new FormData();
    const file = new File([audioBlob], "voicenote.webm", { type: audioBlob.type || "audio/webm" });
    formData.append("file", file);
    formData.append("model", "whisper-large-v3-turbo");
    formData.append("temperature", "0.2");

    const response = await fetch(GROQ_TRANSCRIPTIONS_URL, {
      method: "POST",
      body: formData
    });

    if (response.ok) {
      const data = await response.json();
      return (data.text || "").trim();
    } else {
      console.warn("Groq Whisper API returned non-OK status:", response.status);
    }
  } catch (err) {
    console.warn("Groq Whisper transcription network error:", err);
  }
  return "";
}

// Send Chat Completion Request to Groq with Fallback
async function processAssistantResponse() {
  typingIndicator.style.display = "flex";
  scrollToBottom();

  const allOptions = Array.from(modelSelect.options).map((opt) => opt.value);
  const selectedModel = modelSelect.value;
  const candidateModels = [
    selectedModel,
    ...allOptions.filter((m) => m !== selectedModel),
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "qwen/qwen3.8-27b",
    "allam-2-7b"
  ];
  const uniqueCandidates = [...new Set(candidateModels.filter(Boolean))];

  let success = false;
  let lastErrorMessage = "";

  try {
    for (const modelToTry of uniqueCandidates) {
      let fatalError = false;
      try {
        const response = await callGroqAPI(modelToTry, conversationHistory);

        if (!response.ok) {
          const contentType = response.headers.get("content-type") || "";
          const errorData = contentType.includes("application/json")
            ? await response.json().catch(() => ({}))
            : {};
          const errCode = errorData?.error?.code || "";
          const errMsg = errorData?.error?.message || `HTTP ${response.status}`;
          lastErrorMessage = errMsg;

          // Fail fast on auth, missing backend route, or missing server API key
          if (
            response.status === 401 ||
            response.status === 403 ||
            errCode === "invalid_api_key" ||
            errCode === "missing_api_key" ||
            (response.status === 404 && !contentType.includes("application/json"))
          ) {
            if (response.status === 404 && !contentType.includes("application/json")) {
              lastErrorMessage = "Backend endpoint /api/chat not found. Deploy this folder on Netlify with netlify/functions and set GROQ_API_KEY in Netlify Environment Variables.";
            }
            fatalError = true;
            throw new Error(lastErrorMessage);
          }
          continue;
        }

        const data = await response.json();
        const botReply = data.choices[0]?.message?.content;
        if (!botReply) continue;

        // Sync dropdown to the working model
        if (!Array.from(modelSelect.options).some((o) => o.value === modelToTry)) {
          const newOpt = document.createElement("option");
          newOpt.value = modelToTry;
          newOpt.textContent = modelToTry;
          modelSelect.appendChild(newOpt);
        }
        modelSelect.value = modelToTry;

        // Append AI Response
        appendMessage("assistant", botReply);
        conversationHistory.push({ role: "assistant", content: botReply });
        success = true;
        break;
      } catch (err) {
        lastErrorMessage = err.message || "Network error";
        if (fatalError) {
          break;
        }
      }
    }

    if (!success) {
      throw new Error(lastErrorMessage || "All Groq model attempts failed.");
    }
  } catch (error) {
    console.error("Groq Chat Error:", error);
    appendMessage(
      "assistant",
      `⚠️ **Connection Issue:** ${error.message}\n\n*Tip: Please check your internet connection or active models in Groq.*`
    );
  } finally {
    typingIndicator.style.display = "none";
    userInput.disabled = false;
    sendBtn.disabled = false;
    micBtn.disabled = false;
    userInput.focus();
    scrollToBottom();
  }
}

// Send Text Message Handler
chatForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const messageText = userInput.value.trim();
  if (!messageText) return;

  // Track user prompt for language & voice intent detection
  lastUserPrompt = messageText;

  // Append user message
  appendMessage("user", messageText);
  conversationHistory.push({ role: "user", content: messageText });

  // Reset input field
  userInput.value = "";
  userInput.style.height = "auto";
  userInput.disabled = true;
  sendBtn.disabled = true;
  micBtn.disabled = true;

  await processAssistantResponse();
});

// ==========================================================================
// VOICE NOTE RECORDING & TRANSCRIPTION
// ==========================================================================

// Setup Web Speech Recognition (for instant live transcription preview)
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

function setupLiveSpeechRecognition() {
  if (!SpeechRecognition) return null;

  try {
    const recognizer = new SpeechRecognition();
    recognizer.continuous = true;
    recognizer.interimResults = true;
    recognizer.lang = navigator.language || "en-US";

    recognizer.onresult = (event) => {
      let interim = "";
      let final = "";
      for (let i = 0; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          final += event.results[i][0].transcript + " ";
        } else {
          interim += event.results[i][0].transcript;
        }
      }
      liveTranscribedText = (final + interim).trim();
      if (recPreview) {
        recPreview.textContent = liveTranscribedText || "Listening... speak now";
      }
    };

    recognizer.onerror = (e) => {
      console.warn("SpeechRecognition error:", e);
    };

    return recognizer;
  } catch (err) {
    console.warn("Failed to initialize SpeechRecognition:", err);
    return null;
  }
}

// Start Voice Recording
async function startVoiceRecording() {
  try {
    stopAnySpeech();
    if (activeAudioElement) {
      activeAudioElement.pause();
    }

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    
    // Choose optimal mimeType supported by browser
    let options = {};
    if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
      options = { mimeType: "audio/webm;codecs=opus" };
    } else if (MediaRecorder.isTypeSupported("audio/webm")) {
      options = { mimeType: "audio/webm" };
    } else if (MediaRecorder.isTypeSupported("audio/mp4")) {
      options = { mimeType: "audio/mp4" };
    } else if (MediaRecorder.isTypeSupported("audio/ogg")) {
      options = { mimeType: "audio/ogg" };
    }

    mediaRecorder = new MediaRecorder(stream, options);
    audioChunks = [];
    liveTranscribedText = "";
    recordingSeconds = 0;

    mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        audioChunks.push(event.data);
      }
    };

    mediaRecorder.start(100);

    // Start Web Speech recognition for live preview if available
    speechRecognizer = setupLiveSpeechRecognition();
    if (speechRecognizer) {
      try {
        speechRecognizer.start();
      } catch (err) {
        console.warn("Could not start speechRecognizer:", err);
      }
    }

    // Update UI for recording state
    recordingBar.style.display = "flex";
    recordTimer.textContent = "00:00";
    recPreview.textContent = "Listening... speak now";
    chatForm.style.display = "none";

    recordingInterval = setInterval(() => {
      recordingSeconds++;
      const m = Math.floor(recordingSeconds / 60);
      const s = recordingSeconds % 60;
      recordTimer.textContent = `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
    }, 1000);

  } catch (err) {
    console.error("Microphone access error:", err);
    alert("Microphone access was denied or is not available. Please allow microphone permission in your browser.");
  }
}

// Stop and discard recording
function cancelVoiceRecording() {
  if (recordingInterval) {
    clearInterval(recordingInterval);
    recordingInterval = null;
  }

  if (speechRecognizer) {
    try { speechRecognizer.stop(); } catch (e) {}
    speechRecognizer = null;
  }

  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    mediaRecorder.stream.getTracks().forEach(track => track.stop());
    mediaRecorder.stop();
  }

  audioChunks = [];
  recordingBar.style.display = "none";
  chatForm.style.display = "block";
}

// Stop and send voice note
async function finishAndSendVoiceNote() {
  if (!mediaRecorder || mediaRecorder.state === "inactive") return;

  const durationSec = recordingSeconds;

  if (recordingInterval) {
    clearInterval(recordingInterval);
    recordingInterval = null;
  }

  if (speechRecognizer) {
    try { speechRecognizer.stop(); } catch (e) {}
  }

  // Hide recording bar and restore form
  recordingBar.style.display = "none";
  chatForm.style.display = "block";
  userInput.disabled = true;
  sendBtn.disabled = true;
  micBtn.disabled = true;

  // Complete recorder
  mediaRecorder.stream.getTracks().forEach(track => track.stop());

  mediaRecorder.onstop = async () => {
    const mimeType = mediaRecorder.mimeType || "audio/webm";
    const audioBlob = new Blob(audioChunks, { type: mimeType });
    const audioUrl = URL.createObjectURL(audioBlob);

    // Show temporary typing indicator while transcribing
    typingIndicator.style.display = "flex";
    typingIndicator.querySelector(".typing-text").textContent = "Transcribing voice note...";
    scrollToBottom();

    let finalPrompt = liveTranscribedText.trim();

    // If live speech recognition didn't yield text, call Groq Whisper API
    if (!finalPrompt && audioBlob.size > 500) {
      finalPrompt = await transcribeAudioWithGroq(audioBlob);
    }

    // Fallback prompt if voice was silent or transcription returned empty
    if (!finalPrompt) {
      finalPrompt = "Voice note received (Real estate aur universal knowledge ke baray mein rehnumai karein)";
    }

    lastUserPrompt = finalPrompt;

    // Reset typing text
    typingIndicator.querySelector(".typing-text").textContent = "EstateAI is thinking...";

    // Append user's voice note to chat
    appendMessage("user", finalPrompt, {
      audioUrl: audioUrl,
      duration: durationSec
    });

    conversationHistory.push({
      role: "user",
      content: finalPrompt
    });

    // Send to Groq for assistant reply
    await processAssistantResponse();
  };

  mediaRecorder.stop();
}

// Microphone Button Click
micBtn.addEventListener("click", () => {
  startVoiceRecording();
});

// Cancel Recording Button
cancelRecordBtn.addEventListener("click", () => {
  cancelVoiceRecording();
});

// Send Voice Note Button
sendRecordBtn.addEventListener("click", () => {
  finishAndSendVoiceNote();
});

// Auto focus and sync models on load
window.addEventListener("DOMContentLoaded", () => {
  userInput.focus();
  syncAvailableModels();
  renderHistoryList();

  // Restore last active conversation if present and has messages
  try {
    const savedActiveId = localStorage.getItem(STORAGE_KEY_ACTIVE_CHAT);
    const chats = getSavedChats();
    if (savedActiveId) {
      const activeRecord = chats.find((c) => c.id === savedActiveId);
      if (activeRecord && activeRecord.messages && activeRecord.messages.length > 0) {
        loadChat(savedActiveId);
      }
    }
  } catch (e) {
    console.warn("Could not restore last active conversation:", e);
  }

  // Ensure conversationHistory has updated system prompt
  if (conversationHistory.length > 0 && conversationHistory[0].role === "system") {
    conversationHistory[0].content = UNIVERSAL_SYSTEM_PROMPT;
  }

  // Pre-load speech synthesis voices
  if ("speechSynthesis" in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => {
      window.speechSynthesis.getVoices();
    };
  }
});

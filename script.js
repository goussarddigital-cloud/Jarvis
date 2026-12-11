const mic = document.getElementById("mic");
const send = document.getElementById("send");
const command = document.getElementById("command");
const response = document.getElementById("response");
const status = document.getElementById("status");
const wave = document.getElementById("wave");
const conversation = document.getElementById("conversation");
const systemStatus = document.getElementById("systemStatus");

// Existing JARVIS Cloudflare Worker connection
const JARVIS_URL = "https://late-star-8ba1.ewangoussard6.workers.dev/";

// Speech output: uses voices installed on this device/browser.
let availableVoices = [];

function loadVoices() {
  if ("speechSynthesis" in window) {
    availableVoices = speechSynthesis.getVoices();
  }
}

if ("speechSynthesis" in window) {
  loadVoices();
  speechSynthesis.addEventListener("voiceschanged", loadVoices);
}

function setStatus(message) {
  status.textContent = message;
  if (systemStatus) {
    systemStatus.textContent =
      message.includes("ERROR") ? "CHECK CONNECTION" : "SYSTEM ONLINE";
  }
}

function addMessage(text, sender) {
  const item = document.createElement("div");
  item.className = sender === "user"
    ? "message user-message"
    : "message jarvis-message";

  const label = document.createElement("span");
  label.className = "message-label";
  label.textContent = sender === "user" ? "YOU" : "J.A.R.V.I.S";

  const paragraph = document.createElement("p");
  paragraph.textContent = text;

  item.append(label, paragraph);
  conversation.appendChild(item);
  conversation.scrollTop = conversation.scrollHeight;

  // Keep the most recent 30 visible messages.
  while (conversation.children.length > 30) {
    conversation.removeChild(conversation.firstElementChild);
  }
}

function speak(text) {
  response.textContent = text;

  if (!("speechSynthesis" in window)) {
    setStatus("VOICE OUTPUT UNAVAILABLE");
    return;
  }

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  const preferredVoice = availableVoices.find(voice =>
    /Google UK English Male|Microsoft George|Microsoft Ryan|Daniel|Arthur|Thomas/i.test(voice.name)
  ) || availableVoices.find(voice =>
    /English.*(UK|United Kingdom|British)/i.test(voice.name) &&
    !/female/i.test(voice.name)
  );

  if (preferredVoice) {
    utterance.voice = preferredVoice;
    utterance.lang = preferredVoice.lang;
  } else {
    utterance.lang = "en-GB";
  }

  utterance.rate = 0.90;
  utterance.pitch = 0.78;
  utterance.volume = 1;

  utterance.onstart = () => {
    wave.classList.add("active");
    document.getElementById("reactor")?.classList.add("speaking");
  };

  utterance.onend = () => {
    wave.classList.remove("active");
    document.getElementById("reactor")?.classList.remove("speaking");
  };

  speechSynthesis.speak(utterance);
}

async function processCommand(text) {
  const input = text.trim();
  if (!input) return;

  addMessage(input, "user");
  command.value = "";
  setStatus("JARVIS IS THINKING...");
  wave.classList.add("active");

  try {
    const result = await fetch(JARVIS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: input })
    });

    const data = await result.json();

    if (!result.ok) {
      throw new Error(data.error || "AI connection failed.");
    }

    if (!data.reply) {
      throw new Error("JARVIS returned an empty response.");
    }

    addMessage(data.reply, "jarvis");
    speak(data.reply);
    setStatus("JARVIS IS STANDING BY");

  } catch (error) {
    console.error("JARVIS error:", error);
    const message = "I'm having trouble connecting to my AI brain. Please try again.";
    addMessage(message, "jarvis");
    speak(message);
    setStatus("CONNECTION ERROR");
  } finally {
    wave.classList.remove("active");
  }
}

send.addEventListener("click", () => {
  processCommand(command.value);
});

command.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    processCommand(command.value);
  }
});

// Navigation between JARVIS workspaces
function showPanel(panelId) {
  document.querySelectorAll(".panel").forEach(panel => {
    panel.classList.toggle("active", panel.id === panelId);
  });

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle("active", button.dataset.panel === panelId);
  });
}

document.querySelectorAll("[data-panel]").forEach(button => {
  button.addEventListener("click", () => showPanel(button.dataset.panel));
});

// Development and research prompts currently go to Gemini as normal requests.
// Live web research and automatic file generation require additional backend tools.
document.getElementById("developmentSend").addEventListener("click", () => {
  const prompt = document.getElementById("developmentPrompt").value.trim();
  if (!prompt) return;
  showPanel("home");
  processCommand("Website development request: " + prompt);
});

document.getElementById("researchSend").addEventListener("click", () => {
  const prompt = document.getElementById("researchPrompt").value.trim();
  if (!prompt) return;
  showPanel("home");
  processCommand("Business research request: " + prompt);
});

// Voice recognition
const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

if (SpeechRecognition) {
  const recognition = new SpeechRecognition();
  recognition.lang = "en-US";
  recognition.continuous = false;
  recognition.interimResults = false;

  mic.addEventListener("click", () => {
    try {
      setStatus("LISTENING...");
      wave.classList.add("active");
      recognition.start();
    } catch (error) {
      setStatus("VOICE ALREADY ACTIVE");
    }
  });

  recognition.onresult = event => {
    const spokenText = event.results[0][0].transcript;
    command.value = spokenText;
    processCommand(spokenText);
  };

  recognition.onend = () => {
    wave.classList.remove("active");
    if (status.textContent === "LISTENING...") {
      setStatus("JARVIS IS STANDING BY");
    }
  };

  recognition.onerror = event => {
    console.error("Speech recognition error:", event.error);
    wave.classList.remove("active");
    setStatus("VOICE INPUT ERROR");
  };
} else {
  mic.addEventListener("click", () => {
    const message =
      "Voice recognition is not supported in this browser. Please use the text command box.";
    addMessage(message, "jarvis");
    speak(message);
  });
}

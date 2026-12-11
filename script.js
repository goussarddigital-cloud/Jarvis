
/* =========================================================
   J.A.R.V.I.S — WEBSITE BUILDER + AI ASSISTANT
   ========================================================= */

// Your existing Cloudflare Worker
const WORKER_URL = "https://late-star-8ba1.ewangoussard6.workers.dev/";

// Website currently being edited
let currentWebsite = null;
let isBuilding = false;
let conversationHistory = [];

// Elements
const commandInput = document.getElementById("command");
const sendButton = document.getElementById("send");
const conversation = document.getElementById("conversation");
const responseElement = document.getElementById("response");
const statusElement = document.getElementById("status");
const systemStatus = document.getElementById("systemStatus");

const developmentPrompt = document.getElementById("developmentPrompt");
const developmentSend = document.getElementById("developmentSend");
const revisionPrompt = document.getElementById("revisionPrompt");
const revisionSend = document.getElementById("revisionSend");

const websitePreview = document.getElementById("websitePreview");
const previewEmpty = document.getElementById("previewEmpty");
const previewStatus = document.getElementById("previewStatus");
const previewAddress = document.getElementById("previewAddress");

const researchPrompt = document.getElementById("researchPrompt");
const researchSend = document.getElementById("researchSend");

const micButton = document.getElementById("mic");
const reactor = document.getElementById("reactor");

// ---------------------------------------------------------
// NAVIGATION
// ---------------------------------------------------------

function openPanel(panelName) {
    document.querySelectorAll(".panel").forEach(panel => {
        panel.classList.remove("active");
    });

    document.querySelectorAll(".nav-btn").forEach(button => {
        button.classList.remove("active");
    });

    const selectedPanel = document.getElementById(panelName);

    if (selectedPanel) {
        selectedPanel.classList.add("active");
    }

    const selectedButton = document.querySelector(
        `.nav-btn[data-panel="${panelName}"]`
    );

    if (selectedButton) {
        selectedButton.classList.add("active");
    }
}

document.querySelectorAll("[data-panel]").forEach(button => {
    button.addEventListener("click", () => {
        openPanel(button.dataset.panel);
    });
});

// ---------------------------------------------------------
// DISPLAY MESSAGES
// ---------------------------------------------------------

function addMessage(message, sender = "jarvis") {
    if (!conversation) return;

    const messageBox = document.createElement("div");
    messageBox.className =
        sender === "user"
            ? "message user-message"
            : "message jarvis-message";

    const label = document.createElement("span");
    label.className = "message-label";
    label.textContent = sender === "user" ? "YOU" : "J.A.R.V.I.S";

    const paragraph = document.createElement("p");
    paragraph.textContent = message;

    messageBox.appendChild(label);
    messageBox.appendChild(paragraph);

    conversation.appendChild(messageBox);
    messageBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function setStatus(message, busy = false) {
    if (statusElement) {
        statusElement.textContent = message;
    }

    if (systemStatus) {
        systemStatus.textContent = busy ? "PROCESSING" : "SYSTEM ONLINE";
    }

    if (reactor) {
        reactor.classList.toggle("working", busy);
    }
}

// ---------------------------------------------------------
// WORKER CONNECTION
// ---------------------------------------------------------

async function callWorker(payload) {
    const response = await fetch(WORKER_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
    });

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error("The AI server returned an unreadable response.");
    }

    if (!response.ok || data.error) {
        throw new Error(data.error || `Server error: ${response.status}`);
    }

    return data;
}

// ---------------------------------------------------------
// WEBSITE PREVIEW
// ---------------------------------------------------------

function createPreviewDocument(website) {
    const html = website.html || "";
    const css = website.css || "";
    const js = website.js || "";

    // Insert the generated CSS into the website document.
    const styleTag = `<style>${css}</style>`;

    let finalHTML = html;

    if (/<\/head>/i.test(finalHTML)) {
        finalHTML = finalHTML.replace(/<\/head>/i, `${styleTag}</head>`);
    } else {
        finalHTML = `${styleTag}${finalHTML}`;
    }

    // Insert generated JavaScript before the closing body tag.
    // The script runs only inside the isolated preview iframe.
    const scriptTag = `<script>${js.replace(/<\/script/gi, "<\\/script")}<\/script>`;

    if (/<\/body>/i.test(finalHTML)) {
        finalHTML = finalHTML.replace(/<\/body>/i, `${scriptTag}</body>`);
    } else {
        finalHTML += scriptTag;
    }

    return finalHTML;
}

function showWebsite(website) {
    if (
        !website ||
        typeof website.html !== "string" ||
        typeof website.css !== "string" ||
        typeof website.js !== "string"
    ) {
        throw new Error("The generated website is incomplete.");
    }

    currentWebsite = {
        html: website.html,
        css: website.css,
        js: website.js
    };

    const previewDocument = createPreviewDocument(currentWebsite);

    websitePreview.removeAttribute("hidden");
    previewEmpty.style.display = "none";

    // Isolated live preview; the website does not replace JARVIS.
    websitePreview.srcdoc = previewDocument;

    previewStatus.textContent = "WEBSITE GENERATED";
    previewAddress.textContent = "JARVIS LIVE PREVIEW";

    // Allow website revisions.
    revisionPrompt.disabled = false;
    revisionSend.disabled = false;

    setStatus("WEBSITE READY", false);
}

// ---------------------------------------------------------
// BUILD A WEBSITE
// ---------------------------------------------------------

async function buildWebsite(prompt) {
    if (!prompt.trim() || isBuilding) return;

    isBuilding = true;
    openPanel("development");

    addMessage(prompt, "user");

    setStatus("BUILDING WEBSITE...", true);
    previewStatus.textContent = "GENERATING";
    previewAddress.textContent = "JARVIS IS BUILDING YOUR WEBSITE";

    developmentSend.disabled = true;
    revisionSend.disabled = true;

    if (previewEmpty) {
        previewEmpty.style.display = "flex";
    }

    try {
        const data = await callWorker({
            action: "generate_website",
            message: prompt
        });

        if (data.type !== "website" || !data.website) {
            throw new Error("The AI did not return a complete website.");
        }

        showWebsite(data.website);

        // Deliberately no spoken response during website creation.
        addMessage("Website successfully generated. You can now preview it and request changes.", "jarvis");

        if (responseElement) {
            responseElement.textContent = "Website generated successfully.";
        }

    } catch (error) {
        setStatus("BUILD FAILED", false);
        previewStatus.textContent = "GENERATION FAILED";
        previewAddress.textContent = "Please try again.";

        addMessage(`Website generation failed: ${error.message}`, "jarvis");

    } finally {
        isBuilding = false;
        developmentSend.disabled = false;
        revisionSend.disabled = !currentWebsite;
    }
}

// ---------------------------------------------------------
// UPDATE AN EXISTING WEBSITE
// ---------------------------------------------------------

async function updateWebsite(prompt) {
    if (!prompt.trim() || isBuilding) return;

    if (!currentWebsite) {
        addMessage("Build a website first, then I can update it.", "jarvis");
        return;
    }

    isBuilding = true;

    addMessage(prompt, "user");

    setStatus("UPDATING WEBSITE...", true);
    previewStatus.textContent = "UPDATING";

    revisionSend.disabled = true;
    developmentSend.disabled = true;

    try {
        const data = await callWorker({
            action: "update_website",
            message: prompt,
            existingWebsite: currentWebsite
        });

        if (data.type !== "website" || !data.website) {
            throw new Error("The AI did not return the updated website.");
        }

        showWebsite(data.website);

        // No spoken response during revisions.
        addMessage("Website updated. The new version is now visible in the preview.", "jarvis");

    } catch (error) {
        setStatus("UPDATE FAILED", false);
        previewStatus.textContent = "UPDATE FAILED";

        addMessage(`Website update failed: ${error.message}`, "jarvis");

    } finally {
        isBuilding = false;
        developmentSend.disabled = false;
        revisionSend.disabled = !currentWebsite;
    }
}

// ---------------------------------------------------------
// AUTOMATIC WEBSITE COMMAND DETECTION
// ---------------------------------------------------------

function isWebsiteRequest(message) {
    const text = message.toLowerCase();

    const keywords = [
        "build a website",
        "build me a website",
        "create a website",
        "create me a website",
        "make a website",
        "make me a website",
        "design a website",
        "develop a website",
        "generate a website",
        "build a landing page",
        "create a landing page",
        "build me a landing page",
        "create me a landing page",
        "website for a",
        "website for my",
        "build an ecommerce",
        "create an ecommerce"
    ];

    return keywords.some(keyword => text.includes(keyword));
}

function isWebsiteRevision(message) {
    const text = message.toLowerCase();

    const keywords = [
        "change the website",
        "update the website",
        "modify the website",
        "improve the website",
        "make the website",
        "add to the website",
        "remove from the website",
        "change the hero",
        "change the colors",
        "change the colours",
        "make it more realistic",
        "add more animations",
        "add 3d",
        "add 3d effects",
        "make it interactive"
    ];

    return currentWebsite &&
        keywords.some(keyword => text.includes(keyword));
}

// ---------------------------------------------------------
// NORMAL CHAT — VOICE IS ONLY USED HERE
// ---------------------------------------------------------

async function sendChat(message) {
    if (!message.trim() || isBuilding) return;

    addMessage(message, "user");

    setStatus("THINKING...", true);

    try {
        const data = await callWorker({
            action: "chat",
            message,
            history: conversationHistory.slice(-12)
        });

        const reply = data.reply || "I couldn't generate a response.";

        conversationHistory.push(
            { role: "user", parts: [{ text: message }] },
            { role: "model", parts: [{ text: reply }] }
        );

        addMessage(reply, "jarvis");

        if (responseElement) {
            responseElement.textContent = reply;
        }

        // Normal conversation can use speech.
        speak(reply);

    } catch (error) {
        addMessage(`Connection error: ${error.message}`, "jarvis");
    } finally {
        setStatus("JARVIS IS STANDING BY", false);
    }
}

// ---------------------------------------------------------
// MAIN COMMAND BOX
// ---------------------------------------------------------

async function handleCommand(message) {
    const prompt = message.trim();

    if (!prompt || isBuilding) return;

    if (commandInput) {
        commandInput.value = "";
    }

    // A clear new website request starts generation immediately.
    if (isWebsiteRequest(prompt)) {
        developmentPrompt.value = prompt;
        await buildWebsite(prompt);
        return;
    }

    // If a website already exists, likely design changes update it.
    if (isWebsiteRevision(prompt)) {
        revisionPrompt.value = prompt;
        await updateWebsite(prompt);
        return;
    }

    // Everything else is ordinary chat.
    await sendChat(prompt);
}

if (sendButton) {
    sendButton.addEventListener("click", () => {
        handleCommand(commandInput.value);
    });
}

if (commandInput) {
    commandInput.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            handleCommand(commandInput.value);
        }
    });
}

// ---------------------------------------------------------
// DEVELOPMENT BUTTONS
// ---------------------------------------------------------

if (developmentSend) {
    developmentSend.addEventListener("click", () => {
        buildWebsite(developmentPrompt.value);
    });
}

if (revisionSend) {
    revisionSend.addEventListener("click", () => {
        updateWebsite(revisionPrompt.value);
    });
}

// ---------------------------------------------------------
// RESEARCH MODULE
// ---------------------------------------------------------

if (researchSend) {
    researchSend.addEventListener("click", async () => {
        const prompt = researchPrompt.value.trim();

        if (!prompt || isBuilding) return;

        openPanel("home");
        await sendChat(prompt);
    });
}

// ---------------------------------------------------------
// SPEECH OUTPUT — DISABLED DURING WEBSITE BUILDING
// ---------------------------------------------------------

function speak(message) {
    if (!("speechSynthesis" in window)) return;
    if (isBuilding) return;

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(message);
    utterance.rate = 1;
    utterance.pitch = 0.95;

    window.speechSynthesis.speak(utterance);
}

// ---------------------------------------------------------
// VOICE INPUT
// ---------------------------------------------------------

const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

let recognition = null;

if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
        setStatus("LISTENING...", false);
    };

    recognition.onresult = event => {
        const spokenText = event.results[0][0].transcript;
        handleCommand(spokenText);
    };

    recognition.onerror = () => {
        setStatus("VOICE INPUT UNAVAILABLE", false);
    };

    recognition.onend = () => {
        if (!isBuilding) {
            setStatus("JARVIS IS STANDING BY", false);
        }
    };
}

if (micButton) {
    micButton.addEventListener("click", () => {
        if (!recognition) {
            addMessage("Voice recognition is not supported by this browser.", "jarvis");
            return;
        }

        if (isBuilding) return;

        try {
            recognition.start();
        } catch (error) {
            console.log("Voice recognition is already active.");
        }
    });
}

// ---------------------------------------------------------
// INITIALIZATION
// ---------------------------------------------------------

if (revisionPrompt) revisionPrompt.disabled = true;
if (revisionSend) revisionSend.disabled = true;

setStatus("JARVIS IS STANDING BY", false);

console.log("J.A.R.V.I.S website builder initialized.");
      

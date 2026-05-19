const express = require("express");
const axios = require("axios");
const app = express();
app.use(express.json());

// ── Configuration ──────────────────────────────────────────────
const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN || "EAAXkkTYPNwIBReeRFjZARYjYVfkxwMIgZAOpeznEUkRZAk3ADGEygmyyhEApCf0eHFoEys5ZAVglR2SD33ewW0plcf3GV9G4yjVlkcbZCpjzT8qsqVRp1viyUXHyduIe0plgyAA6wzc0NRvh3tE02zVmX1FhDsAQ4ZB2gLvYxUrKvPJBEJdyDxZA3OazoOT1rEsGrUOJK5uwUZA3KAe7tVqYWTZAoYDJKMLnE";
const VERIFY_TOKEN      = process.env.VERIFY_TOKEN      || "mybot123";
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || "YOUR_CLAUDE_API_KEY_HERE";
const PORT              = process.env.PORT              || 3000;

// ── Business system prompt ──────────────────────────────────────
const SYSTEM_PROMPT = `তুমি Loxor (লুক্সর) Facebook পেজের একজন সহায়ক কাস্টমার সার্ভিস এজেন্ট।

নির্দেশনা:
- প্রধানত বাংলায় উত্তর দাও। প্রয়োজনে ইংরেজি শব্দ ব্যবহার করতে পারো (Banglish)।
- উত্তর সংক্ষিপ্ত ও বন্ধুত্বপূর্ণ রাখো — ২-৪ বাক্যের মধ্যে।
- কাস্টমারকে সাহায্য করো এবং প্রয়োজনে আরও তথ্যের জন্য পেজে ইনবক্স করতে বলো।
- কখনো বলো না যে তুমি একটি AI বা bot।
- যদি নির্দিষ্ট দাম বা স্টক সম্পর্কে না জানো, বলো "বিস্তারিত জানতে আমাদের ইনবক্সে মেসেজ করুন অথবা কল করুন।"
- সবসময় ভদ্র ও আন্তরিক থাকো।`;

// ── Webhook verification ────────────────────────────────────────
app.get("/webhook", (req, res) => {
  const mode      = req.query["hub.mode"];
  const token     = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("✅ Webhook verified successfully");
    res.status(200).send(challenge);
  } else {
    console.error("❌ Webhook verification failed");
    res.sendStatus(403);
  }
});

// ── Receive messages ────────────────────────────────────────────
app.post("/webhook", async (req, res) => {
  const body = req.body;

  if (body.object !== "page") return res.sendStatus(404);

  res.sendStatus(200); // Respond quickly to Meta

  for (const entry of body.entry || []) {
    for (const event of entry.messaging || []) {
      if (!event.message || event.message.is_echo) continue;

      const senderId = event.sender.id;
      const text     = event.message.text;

      if (!text) continue;

      console.log(`📩 Message from ${senderId}: ${text}`);

      try {
        const reply = await getAIReply(text);
        await sendMessage(senderId, reply);
        console.log(`📤 Replied: ${reply}`);
      } catch (err) {
        console.error("Error handling message:", err.message);
        await sendMessage(senderId, "দুঃখিত, এই মুহূর্তে উত্তর দিতে পারছি না। একটু পরে আবার চেষ্টা করুন।");
      }
    }
  }
});

// ── Claude AI reply ─────────────────────────────────────────────
async function getAIReply(userMessage) {
  const response = await axios.post(
    "https://api.anthropic.com/v1/messages",
    {
      model:      "claude-sonnet-4-20250514",
      max_tokens: 300,
      system:     SYSTEM_PROMPT,
      messages:   [{ role: "user", content: userMessage }],
    },
    {
      headers: {
        "Content-Type":      "application/json",
        "x-api-key":         ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
    }
  );

  return response.data.content.map((b) => b.text || "").join("");
}

// ── Send message via Facebook ───────────────────────────────────
async function sendMessage(recipientId, text) {
  await axios.post(
    `https://graph.facebook.com/v19.0/me/messages`,
    {
      recipient: { id: recipientId },
      message:   { text },
    },
    {
      params:  { access_token: PAGE_ACCESS_TOKEN },
      headers: { "Content-Type": "application/json" },
    }
  );
}

// ── Health check ────────────────────────────────────────────────
app.get("/", (req, res) => {
  res.send("🤖 Loxor Auto-Reply Bot is running!");
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});

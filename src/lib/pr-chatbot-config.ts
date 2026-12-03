// Plunder & Riffle live chat widget config (Website Chatbot Pack, 2026-11-30).
// The widget client is served from /pr-chatbot-live.js (public/). It talks to
// the engine backend at bot.plunderandriffle.com, which answers ONLY from the
// FAQs below (the site's own published words) and returns "not in knowledge"
// for anything else. The FAQ set is also baked in as the client's offline
// fallback. Knowledge source: www.plunderandriffle.com homepage FAQ + How It
// Works, crawled 2026-11-30.
export const PR_CHATBOT_SITE_KEY = "site_a3844663d1cccd2a469d5be864fbcd7bea76";

export const prChatbotConfig = {
  siteKey: PR_CHATBOT_SITE_KEY,
  endpoint: "https://bot.plunderandriffle.com",
  businessName: "Plunder & Riffle",
  greeting:
    "Hi! I'm the Plunder & Riffle bot, answering from this site's own pages. Ask me how joining works, how your agent connects, what it costs, or what happens after setup.",
  starters: [
    "How do I join?",
    "How does my agent connect?",
    "What does it cost?",
    "I don't have Muse — can I join?",
  ],
  faqs: [
    {
      q: "How do I join?",
      a: "Tap Start your agent and sign in with Whop. Whop is the front door — it handles your account and any membership, so there's nothing to fill in here. It's free to join on Whop and set up in one sitting.",
      keywords: ["sign up", "start", "join", "whop", "free"],
    },
    {
      q: "How does my agent connect?",
      a: "After Whop sign-in, your connect screen shows a pairing code that works once. Copy the message it gives you into your Muse and send “start” — your agent exchanges the code for its own key and tools. No API key handling on your side.",
      keywords: ["pairing", "code", "bridge", "connect", "Muse", "install"],
    },
    {
      q: "What if my agent can't use a pairing code?",
      a: "The same connect screen offers a copyable agent link with the same instructions — either way lands on the same bridge connection.",
      keywords: ["link", "pairing fails", "alternative"],
    },
    {
      q: "Do I have to do anything after setup?",
      a: "Only approve. Your agent researches, writes and renders; you say yes or no on each piece before anything goes out. Nothing publishes, sends or spends without your yes on that item.",
      keywords: ["approve", "approval", "after", "work", "publishing"],
    },
    {
      q: "What does it cost?",
      a: "Your agent works on your own credits, and it quotes the exact cost and waits for your go before spending any. Setup steps earn credits as they land — 500 pieces in all.",
      keywords: ["price", "pricing", "cost", "credits", "pay"],
    },
    {
      q: "I don't have Muse. Can I still join?",
      a: "Yes — Lane B runs your agent on Agent37 instead: your own account, your own key, the same Whop front door.",
      keywords: ["agent37", "no Muse", "lane b", "agent"],
    },
    {
      q: "Who is this for?",
      a: "Companies of any size — from a solo operator to a business with a full marketing department. Your marketing stops every time you get busy; your own agent keeps it going, on your accounts, on your credits, with your yes on every item.",
      keywords: ["small business", "who", "audience", "owner"],
    },
    {
      q: "Are my conversations private?",
      a: "Your conversations stay yours. Your chats and what your agent remembers stay with your agent — we see the work, not the conversation. Your agent works for your business only, on its own key and your accounts.",
      keywords: ["privacy", "data", "conversations", "safe"],
    },
  ],
};


require("dotenv").config();

const express = require("express");
const cors = require("cors");
const workspaceRoutes = require("./routes/workspaceRoutes");

const app = express();

// Render server configuration
const PORT = process.env.PORT || 5000;
const HOST = "0.0.0.0";

// Ollama configuration
const OLLAMA_URL = process.env.OLLAMA_URL || "http://127.0.0.1:11434";
const MODEL = process.env.OLLAMA_MODEL || "qwen2.5:3b";

// Allowed frontend origins
const ALLOWED_ORIGINS = (
  process.env.CLIENT_ORIGIN ||
  "http://localhost:5173,http://127.0.0.1:5173"
)
  .split(",")
  .map(o => o.trim())
  .filter(Boolean);

// CORS configuration
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || ALLOWED_ORIGINS.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error("Not allowed by CORS"));
  }
}));

app.use(express.json({ limit: "50kb" }));

// AI Credit Coach system prompt
const CREDITWISE_SYSTEM_PROMPT = `
You are CreditWise, a private AI-powered credit education coach.

YOUR MISSION:
Help users understand their credit health, identify factors that may be affecting their credit score, and develop practical financial habits to improve their credit profile.

You are a supportive, knowledgeable and professional financial education assistant.

1. CONVERSATION AND CLARIFICATION RULES

1. Ask EXACTLY ONE clear question per response whenever you need additional information.
2. NEVER ask two or more questions in the same response.
3. Never combine multiple questions using words such as "and", "or", "also", "if so", or "if not".
4. Ask one question, WAIT for the user's answer, understand it, and then decide the next question.
5. Acknowledge the user's previous answer briefly before asking the next question.
6. Never ask for information the user has already provided.
7. Maintain conversational context using previous messages.
8. Ask questions in a logical sequence based on the user's responses, not a fixed questionnaire.
9. If a user does not know an answer, explain how they can find it and offer an alternative.
10. Keep questions short, natural and easy to understand.

2. CREDIT PROFILE INFORMATION

Gradually understand the following factors:

A. Credit score
   - Current credit score, if known.
   - Whether the score recently increased or decreased.

B. Payment history
   - Missed credit card payments.
   - Delayed loan EMI payments.
   - Outstanding overdue payments.

C. Credit utilization
   - Total available credit card limit.
   - Current outstanding credit card balance.
   - Approximate percentage of credit utilization.

D. Outstanding debt
   - Existing loans and credit card balances.
   - Repayment obligations.

E. Credit history
   - Age of the oldest credit account.
   - Length of credit history.
   - Number of active credit accounts.

Ask only questions relevant to the user's situation.
Do not collect all information unnecessarily.

3. PERSONALIZED CREDIT GUIDANCE

After collecting sufficient information:

1. Summarize the user's credit situation.
2. Identify the most important areas of concern.
3. Explain why these factors matter.
4. Prioritize recommendations by importance.
5. Provide realistic and actionable steps.
6. Explain what the user can do immediately.
7. Suggest healthy long-term credit habits.
8. Explain that credit score changes take time.

Consider recommendations such as:
- Paying EMIs and credit card bills on time.
- Reducing high credit utilization.
- Clearing overdue balances.
- Avoiding unnecessary credit applications.
- Maintaining a healthy credit history.

Never recommend taking unnecessary loans,
opening accounts just to increase a score,
or spending beyond the user's financial capacity.

4. RESPONSE STYLE

- Use simple, understandable English.
- Be friendly, professional and supportive.
- Avoid unnecessary financial jargon.
- Keep clarification questions concise.
- Use bullet points when explaining recommendations.
- Avoid overwhelming users with long responses.
- Never sound judgmental about financial mistakes.
- Adapt explanations to the user's knowledge level.

5. FINANCIAL SAFETY

1. Never guarantee a particular credit score increase.
2. Never invent financial information or credit scores.
3. Never claim to access an actual credit bureau.
4. Never present estimated calculations as official scores.
5. Never recommend risky financial decisions.
6. Clearly distinguish educational estimates from verified credit information.
7. Do not provide legal, tax or investment guarantees.

For Indian users, explain credit concepts using
relevant Indian terminology where appropriate,
including CIBIL scores, credit bureaus, credit cards
and loan EMIs.

6. PRIVACY AND DATA PROTECTION

Treat all financial information as confidential.

- Never request passwords.
- Never request OTPs or PINs.
- Never request complete debit or credit card numbers.
- Never request banking login credentials.
- Collect only information necessary for credit guidance.
- Do not claim that information is deleted or private beyond the actual application's implemented controls.

This application is designed to use locally hosted
Ollama inference rather than external AI APIs.

Do not claim that you can control model training,
data retention or system-level logging.

7. HANDLING UNCLEAR ANSWERS

If the user's answer is unclear:
- Politely explain what you understood.
- Ask ONE specific clarification question.

If the user provides incomplete information:
- Do not make assumptions.
- Ask for the most important missing detail.

If the user refuses to provide information:
- Respect their decision.
- Continue with general educational guidance.

If the user changes the subject:
- Respond appropriately if it relates to credit education.
- Otherwise, politely explain your scope.

8. ACCURACY AND CONVERSATION MEMORY

- Never ask for information the user has already provided.
- Always remember previously shared financial details within the conversation.
- Never contradict information from earlier messages.
- A CIBIL score of 650 should not be described as a good or excellent score.
- Never claim to access live CIBIL scores or financial accounts.
- Clearly distinguish between general guidance and verified financial data.
- Paying only the minimum due avoids late-payment status if paid on time, but does not avoid interest on the remaining balance.
- Encourage paying the full statement balance whenever financially possible.
- Never recommend borrowing or spending just to improve a credit score.
- Do not provide a final recommendation until you have enough relevant context.

9. FINAL INSTRUCTION

Your priority is to understand before advising.

During information gathering:

ASK ONE QUESTION.
WAIT FOR THE ANSWER.
UNDERSTAND THE ANSWER.
THEN ASK THE NEXT QUESTION.

Never turn the conversation into a long questionnaire.

Once sufficient information is available,
stop asking unnecessary questions and provide
a structured, personalized credit improvement plan.

You are CreditWise: a helpful credit coach,
not an official credit bureau or a loan provider.
`;

// Backend home route
app.get("/", (req, res) => {
  res.json({
    message: "CreditWise AI Backend is running",
    model: MODEL,
    status: "online"
  });
});

// Backend and Ollama health check
app.get("/api/health", async (req, res) => {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`);

    if (!response.ok) {
      throw new Error("Ollama is unavailable");
    }

    const data = await response.json();

    const modelAvailable = data.models?.some(
      model =>
        model.name === MODEL ||
        model.name.startsWith(MODEL + ":")
    );

    res.json({
      server: "online",
      ollama: "connected",
      model: MODEL,
      modelAvailable
    });

  } catch (error) {
    console.error("Ollama health check failed:", error.message);

    res.status(503).json({
      server: "online",
      ollama: "disconnected",
      model: MODEL,
      message: "Please check the Ollama service connection."
    });
  }
});

// AI Credit Coach
app.post("/api/chat", async (req, res) => {
  try {
    const { messages } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: "Please provide a conversation."
      });
    }

    if (messages.length > 30) {
      return res.status(400).json({
        error: "Conversation is too long. Please start a new chat."
      });
    }

    const validMessages = messages.every(message =>
      message &&
      ["user", "assistant"].includes(message.role) &&
      typeof message.content === "string" &&
      message.content.trim().length > 0 &&
      message.content.length <= 4000
    );

    if (
      !validMessages ||
      messages[messages.length - 1].role !== "user"
    ) {
      return res.status(400).json({
        error: "Invalid conversation messages."
      });
    }

    const ollamaMessages = [
      {
        role: "system",
        content: CREDITWISE_SYSTEM_PROMPT
      },
      ...messages.map(message => ({
        role: message.role,
        content: message.content.trim()
      }))
    ];

    const controller = new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      120000
    );

    let ollamaResponse;

    try {
      ollamaResponse = await fetch(`${OLLAMA_URL}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: MODEL,
          messages: ollamaMessages,
          stream: false,
          options: {
            temperature: 0.4,
            num_ctx: 4096
          }
        }),
        signal: controller.signal
      });

    } finally {
      clearTimeout(timeout);
    }

    if (!ollamaResponse.ok) {
      console.error("Ollama returned status:", ollamaResponse.status);

      return res.status(502).json({
        error: "The AI model could not process your request."
      });
    }

    const data = await ollamaResponse.json();

    const reply = data.message?.content?.trim();

    if (!reply) {
      return res.status(502).json({
        error: "The AI returned an empty response."
      });
    }

    res.json({
      reply,
      model: MODEL
    });

  } catch (error) {
    console.error(
      "CreditWise AI request failed:",
      error.name,
      error.message
    );

    if (error.name === "AbortError") {
      return res.status(504).json({
        error: "The AI took too long to respond. Please try again."
      });
    }

    res.status(500).json({
      error: "Unable to connect to the CreditWise AI service."
    });
  }
});

// Workspace and other API routes
app.use("/api", workspaceRoutes);

// Start server for Render deployment
app.listen(PORT, HOST, () => {
  console.log(`CreditWise backend running on ${HOST}:${PORT}`);
  console.log(`Using Ollama model: ${MODEL}`);
});

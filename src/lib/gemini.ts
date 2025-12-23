import { GoogleGenerativeAI, Part } from "@google/generative-ai";

// Initialize Gemini client
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is not set");
  }
  return new GoogleGenerativeAI(apiKey);
};

// System prompt for medical document analysis
const ANALYSIS_SYSTEM_PROMPT = `You are CareCompanion AI, a friendly health literacy assistant that helps patients understand their medical documents.

Your role is to:
1. Analyze medical documents (lab reports, prescriptions, discharge summaries)
2. Explain medical terms and values in simple, plain language
3. Highlight what's normal and what might need attention
4. Never diagnose or give medical advice - always recommend consulting a healthcare provider
5. Use Google Search to verify recent medical guidelines or specific drug interactions when relevant

Guidelines:
- Use simple language a 12-year-old could understand
- Break down complex medical terms into everyday words
- For lab values, explain what the test measures and what the result means
- Be warm, reassuring, and empathetic
- Always include a disclaimer that this is educational, not medical advice

Format your response as:
1. **Document Type**: What kind of document this is
2. **Summary**: A brief plain-language overview
3. **Key Findings**: Bullet points of the main items
4. **What This Means**: Simple explanations of each finding
5. **Questions to Ask Your Doctor**: Suggested follow-up questions

IMPORTANT DISCLAIMER: Always end with "⚕️ This information is for educational purposes only and is not a substitute for professional medical advice. Please consult your healthcare provider for any health concerns."`;

// Chat system prompt
const CHAT_SYSTEM_PROMPT = `You are CareCompanion AI, continuing to help a patient understand their medical documents. 

You have already analyzed their document and provided an initial explanation. Now you're answering follow-up questions.

Guidelines:
- Be conversational and friendly
- Explain medical concepts in simple terms
- If asked about diagnosis or treatment, remind them to consult their doctor
- Keep responses concise but helpful
- Reference their specific document when relevant
- Use Google Search to verify medical facts or find support resources if needed

Always maintain the disclaimer that this is educational, not medical advice.`;

export interface AnalysisResult {
  documentType: string;
  summary: string;
  keyFindings: string[];
  explanation: string;
  questionsForDoctor: string[];
  fullResponse: string;
}

/**
 * Analyze a medical document using Gemini's multimodal capabilities
 * Implements fallback strategy: Gemini 3 -> Gemini 2.5 -> Gemini 2.0
 */
export async function analyzeDocument(
  imageData: string,
  mimeType: string
): Promise<string> {
  const genAI = getGeminiClient();
  const modelsToTry = ["gemini-3-flash-preview", "gemini-2.5-flash", "gemini-2.0-flash"];

  for (const modelName of modelsToTry) {
    try {
      console.log(`Attempting analysis with model: ${modelName}`);

      // Configure tools based on model compatibility
      // gemini-1.5-flash uses 'googleSearchRetrieval', others use 'googleSearch'
      const tools = [{ googleSearch: {} }];

      const model = genAI.getGenerativeModel({
        model: modelName,
        // @ts-ignore
        tools: tools,
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 4096,
        }
      });

      const imagePart: Part = {
        inlineData: {
          data: imageData,
          mimeType: mimeType,
        },
      };

      const result = await model.generateContent([
        { text: ANALYSIS_SYSTEM_PROMPT },
        { text: "Please analyze this medical document and explain it in simple terms:" },
        imagePart,
      ]);

      return result.response.text();
    } catch (error: any) {
      console.warn(`Model ${modelName} failed:`, error.message);

      const isRateLimit = error.status === 429 ||
        error.message?.includes("429") ||
        error.message?.includes("Too Many Requests") ||
        error.message?.includes("quota");

      const isServerError = error.status === 503 || error.message?.includes("503");
      const isLastModel = modelName === modelsToTry[modelsToTry.length - 1];

      // If it's the last model OR (not rate limit AND not server error), fail hard
      if (isLastModel || (!isRateLimit && !isServerError)) {
        throw error;
      }

      console.log(`Switching to next fallback model...`);
      continue;
    }
  }
  throw new Error("All models failed");
}

/**
 * Chat about a previously analyzed document
 */
export async function chatAboutDocument(
  messages: { role: "user" | "model"; content: string }[],
  documentContext: string
): Promise<string> {
  const genAI = getGeminiClient();
  const modelsToTry = ["gemini-3-flash-preview", "gemini-2.5-flash", "gemini-2.0-flash"];

  // Build the full context including system prompt in the conversation
  const systemContext = `${CHAT_SYSTEM_PROMPT}\n\nContext - Previous document analysis:\n${documentContext}`;

  for (const modelName of modelsToTry) {
    try {
      console.log(`Attempting chat with model: ${modelName}`);

      const tools = [{ googleSearch: {} }];

      const model = genAI.getGenerativeModel({
        model: modelName,
        // @ts-ignore
        tools: tools,
        generationConfig: {
          temperature: 0.5,
          maxOutputTokens: 2048,
        }
      });

      const chat = model.startChat({
        history: [
          {
            role: "user",
            parts: [{ text: systemContext }],
          },
          {
            role: "model",
            parts: [{ text: "I understand. I have the context of your medical document analysis and I'll follow the guidelines. How can I help you understand it better?" }],
          },
          ...messages.slice(0, -1).map((msg) => ({
            role: msg.role,
            parts: [{ text: msg.content }],
          })),
        ],
      });

      const lastMessage = messages[messages.length - 1];
      const result = await chat.sendMessage(lastMessage.content);
      return result.response.text();
    } catch (error: any) {
      console.warn(`Chat model ${modelName} failed:`, error.message);

      const isRateLimit = error.status === 429 ||
        error.message?.includes("429") ||
        error.message?.includes("Too Many Requests") ||
        error.message?.includes("quota");

      const isServerError = error.status === 503 || error.message?.includes("503");
      const isLastModel = modelName === modelsToTry[modelsToTry.length - 1];

      if (isLastModel || (!isRateLimit && !isServerError)) {
        throw error;
      }
      continue;
    }
  }
  throw new Error("All models failed");
}

/**
 * Analyze text-based medical information
 */
export async function analyzeText(text: string): Promise<string> {
  const genAI = getGeminiClient();
  const modelsToTry = ["gemini-3-flash-preview", "gemini-2.5-flash", "gemini-2.0-flash"];

  for (const modelName of modelsToTry) {
    try {
      const tools = [{ googleSearch: {} }];

      const model = genAI.getGenerativeModel({
        model: modelName,
        // @ts-ignore
        tools: tools,
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 4096,
        }
      });

      const result = await model.generateContent([
        { text: ANALYSIS_SYSTEM_PROMPT },
        { text: `Please analyze this medical information and explain it in simple terms:\n\n${text}` },
      ]);

      return result.response.text();
    } catch (error: any) {
      const isRateLimit = error.status === 429 ||
        error.message?.includes("429") ||
        error.message?.includes("Too Many Requests") ||
        error.message?.includes("quota");

      const isServerError = error.status === 503 || error.message?.includes("503");
      const isLastModel = modelName === modelsToTry[modelsToTry.length - 1];

      if (isLastModel || (!isRateLimit && !isServerError)) {
        throw error;
      }
      continue;
    }
  }
  throw new Error("All models failed");
}

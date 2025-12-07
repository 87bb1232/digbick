import { GoogleGenAI, Type } from "@google/genai";
import { RiskAnalysis, VerificationQuestion, ThreatType } from "../types";

const getAI = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key is missing.");
  }
  return new GoogleGenAI({ apiKey });
};

export const analyzeAudioForScam = async (base64Audio: string): Promise<RiskAnalysis> => {
  try {
    const ai = getAI();
    
    // Prompt updated for "TrustLink" requirements: Detect Deepfakes + Scams
    const prompt = `
      You are "TrustLink AI", a protective sentry for an elderly person. Listen to this 5-8 second phone call segment.
      
      Analyze for TWO threats:
      1. SCAM CONTENT: "Transfer money", "Safe account", "Kidnapped", "Win lottery".
      2. DEEPFAKE VOICE: Robotic tone, unnatural pauses, metallic artifacts, lack of emotion, or audio glitches common in AI synthesis.
      
      Return JSON:
      - riskLevel: "LOW" (Safe/Silence), "MEDIUM" (Suspicious tone/content), "HIGH" (Clear Scam or Deepfake artifact).
      - score: 0-100.
      - isDeepfakeSuspected: boolean (true if voice sounds synthetic).
      - threatType: One of "SAFE", "UNKNOWN", "SCAM_CONTENT", "DEEPFAKE", "BOTH".
      - advice: A VERY SIMPLE, SHORT command in Traditional Chinese. 
        Examples: "聲音似AI！" (Sounds like AI!), "馬上掛斷！" (Hang up!), "問佢密碼！" (Ask Password!).
        Max 10 chars.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          { text: prompt },
          { inlineData: { mimeType: 'audio/wav', data: base64Audio } }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            riskLevel: { type: Type.STRING, enum: ["LOW", "MEDIUM", "HIGH"] },
            score: { type: Type.NUMBER },
            isDeepfakeSuspected: { type: Type.BOOLEAN },
            threatType: { type: Type.STRING, enum: ["SAFE", "UNKNOWN", "SCAM_CONTENT", "DEEPFAKE", "BOTH"] },
            advice: { type: Type.STRING }
          }
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text) as RiskAnalysis;
    }
    throw new Error("No response");

  } catch (error) {
    return {
      riskLevel: "LOW",
      score: 0,
      advice: "監聽中...",
      threatType: ThreatType.SAFE
    };
  }
};

// New: Voice Password / Challenge Generator
export const generateVoicePasswordChallenge = async (relation: string): Promise<VerificationQuestion> => {
  try {
    const ai = getAI();
    // Concept: "Voice Password" - Dynamic Q&A to verify identity
    const prompt = `
      Generate a "Voice Password" challenge for an elderly person to test a caller claiming to be their ${relation}.
      The question should be personal and hard for an AI/Stranger to guess.
      
      Return JSON in Traditional Chinese:
      {
        "question": "A simple question to ask the caller. E.g., 'What is our dog's name?' or 'We went to drink tea where yesterday?'",
        "answerContext": "The key detail to listen for."
      }
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: { 
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
                question: { type: Type.STRING },
                answerContext: { type: Type.STRING }
            }
          }
      }
    });

    if (response.text) {
      return JSON.parse(response.text) as VerificationQuestion;
    }
    throw new Error("Failed");
  } catch (error) {
    return {
      question: "我們家的寵物叫什麼名字？",
      answerContext: "寵物名字"
    };
  }
};
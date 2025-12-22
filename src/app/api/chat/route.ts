import { NextRequest, NextResponse } from "next/server";
import { chatAboutDocument } from "@/lib/gemini";

export const maxDuration = 30;

interface ChatMessage {
    role: "user" | "model";
    content: string;
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { messages, documentContext } = body as {
            messages: ChatMessage[];
            documentContext: string;
        };

        if (!messages || !Array.isArray(messages) || messages.length === 0) {
            return NextResponse.json(
                { error: "No messages provided" },
                { status: 400 }
            );
        }

        if (!documentContext) {
            return NextResponse.json(
                { error: "No document context provided" },
                { status: 400 }
            );
        }

        const response = await chatAboutDocument(messages, documentContext);

        return NextResponse.json({
            success: true,
            response,
        });
    } catch (error) {
        console.error("Chat error:", error);

        const errorMessage = error instanceof Error ? error.message : "Unknown error";

        if (errorMessage.includes("GEMINI_API_KEY")) {
            return NextResponse.json(
                { error: "API key not configured. Please set GEMINI_API_KEY in your environment." },
                { status: 500 }
            );
        }

        if (errorMessage.includes("429") || (error as any)?.status === 429) {
            return NextResponse.json(
                { error: "Rate limit exceeded. Please wait 1 minute before trying again." },
                { status: 429 }
            );
        }

        return NextResponse.json(
            { error: "Failed to process chat message. Please try again." },
            { status: 500 }
        );
    }
}

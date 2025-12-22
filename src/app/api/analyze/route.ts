import { NextRequest, NextResponse } from "next/server";
import { analyzeDocument, analyzeText } from "@/lib/gemini";

export const maxDuration = 60; // Allow up to 60 seconds for Gemini processing

export async function POST(request: NextRequest) {
    try {
        const contentType = request.headers.get("content-type") || "";

        if (contentType.includes("multipart/form-data")) {
            // Handle file upload
            const formData = await request.formData();
            const file = formData.get("file") as File | null;

            if (!file) {
                return NextResponse.json(
                    { error: "No file provided" },
                    { status: 400 }
                );
            }

            // Convert file to base64
            const arrayBuffer = await file.arrayBuffer();
            const base64 = Buffer.from(arrayBuffer).toString("base64");
            const mimeType = file.type;

            // Validate file type
            const validTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
            if (!validTypes.includes(mimeType)) {
                return NextResponse.json(
                    { error: "Invalid file type. Please upload a JPEG, PNG, WebP, or PDF file." },
                    { status: 400 }
                );
            }

            // Analyze the document
            const analysis = await analyzeDocument(base64, mimeType);

            return NextResponse.json({
                success: true,
                analysis,
                documentType: mimeType,
                fileName: file.name,
            });
        } else {
            // Handle text input
            const body = await request.json();
            const { text } = body;

            if (!text || typeof text !== "string") {
                return NextResponse.json(
                    { error: "No text provided" },
                    { status: 400 }
                );
            }

            const analysis = await analyzeText(text);

            return NextResponse.json({
                success: true,
                analysis,
                documentType: "text",
            });
        }
    } catch (error) {
        console.error("Analysis error:", error);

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
            { error: "Failed to analyze document. Please try again." },
            { status: 500 }
        );
    }
}

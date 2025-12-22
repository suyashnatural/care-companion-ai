"use client";

import { useState, useRef, useCallback } from "react";
import { Upload, FileText, Mic, MicOff, Send, Loader2, Heart, AlertCircle, X } from "lucide-react";
import ReactMarkdown from "react-markdown";

interface ChatMessage {
  role: "user" | "model";
  content: string;
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  // Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [isChatting, setIsChatting] = useState(false);

  // Voice state
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle file selection
  const handleFileSelect = useCallback((selectedFile: File) => {
    setFile(selectedFile);
    setError(null);
    setAnalysis(null);
    setChatMessages([]);

    // Create preview for images
    if (selectedFile.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target?.result as string);
      reader.readAsDataURL(selectedFile);
    } else {
      setPreview(null);
    }
  }, []);

  // Handle drag and drop
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      handleFileSelect(droppedFile);
    }
  }, [handleFileSelect]);

  // Analyze document
  const analyzeDocument = async () => {
    if (!file) return;

    setIsAnalyzing(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to analyze document");
      }

      setAnalysis(data.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Send chat message
  const sendChatMessage = async () => {
    if (!chatInput.trim() || !analysis) return;

    const userMessage: ChatMessage = { role: "user", content: chatInput };
    const newMessages = [...chatMessages, userMessage];
    setChatMessages(newMessages);
    setChatInput("");
    setIsChatting(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages,
          documentContext: analysis,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to get response");
      }

      setChatMessages([...newMessages, { role: "model", content: data.response }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat error");
    } finally {
      setIsChatting(false);
    }
  };

  // Voice input
  const toggleVoiceInput = () => {
    if (!("webkitSpeechRecognition" in window) && !("SpeechRecognition" in window)) {
      setError("Voice input is not supported in your browser. Please use Chrome or Edge.");
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setChatInput(prev => prev + " " + transcript);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.onerror = () => {
      setIsListening(false);
      setError("Voice recognition error. Please try again.");
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  // Reset state
  const resetAnalysis = () => {
    setFile(null);
    setPreview(null);
    setAnalysis(null);
    setChatMessages([]);
    setError(null);
  };

  return (
    <main className="min-h-screen">
      {/* Hero Section */}
      <header className="gradient-bg text-white py-16 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <div className="flex items-center justify-center gap-3 mb-4">
            <Heart className="w-10 h-10" />
            <h1 className="text-4xl md:text-5xl font-bold">CareCompanion AI</h1>
          </div>
          <p className="text-xl md:text-2xl opacity-90 mb-2">
            Understand Your Medical Documents
          </p>
          <p className="text-lg opacity-75">
            Upload lab reports, prescriptions, or medical records — get simple explanations anyone can understand.
          </p>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Error Display */}
        {error && (
          <div className="card bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 p-4 mb-6 flex items-start gap-3 animate-slide-up">
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-red-700 dark:text-red-300">{error}</p>
            </div>
            <button onClick={() => setError(null)} className="text-red-500 hover:text-red-700">
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Upload Section */}
        {!analysis && (
          <section className="animate-slide-up">
            <div
              className={`upload-zone ${isDragOver ? "drag-over" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
              />

              {file ? (
                <div className="space-y-4">
                  {preview && (
                    <img
                      src={preview}
                      alt="Document preview"
                      className="max-h-64 mx-auto rounded-lg shadow-lg"
                    />
                  )}
                  <div className="flex items-center justify-center gap-2 text-lg">
                    <FileText className="w-6 h-6 text-primary" />
                    <span className="font-medium">{file.name}</span>
                  </div>
                  <p className="text-sm text-gray-500">Click or drop to change file</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <Upload className="w-16 h-16 mx-auto text-gray-400" />
                  <div>
                    <p className="text-xl font-medium text-gray-700 dark:text-gray-300">
                      Drop your medical document here
                    </p>
                    <p className="text-gray-500 mt-1">
                      or click to browse
                    </p>
                  </div>
                  <p className="text-sm text-gray-400">
                    Supports JPEG, PNG, WebP, and PDF files
                  </p>
                </div>
              )}
            </div>

            {file && (
              <div className="mt-6 text-center">
                <button
                  onClick={analyzeDocument}
                  disabled={isAnalyzing}
                  className="btn-primary inline-flex items-center gap-2 text-lg"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <FileText className="w-5 h-5" />
                      Analyze Document
                    </>
                  )}
                </button>
              </div>
            )}
          </section>
        )}

        {/* Analysis Results */}
        {analysis && (
          <section className="animate-slide-up space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold gradient-text">Analysis Results</h2>
              <button
                onClick={resetAnalysis}
                className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 flex items-center gap-1"
              >
                <X className="w-4 h-4" />
                Analyze New Document
              </button>
            </div>

            {/* Document Preview */}
            {preview && (
              <div className="card p-4">
                <img
                  src={preview}
                  alt="Analyzed document"
                  className="max-h-48 mx-auto rounded-lg"
                />
              </div>
            )}

            {/* Analysis Content */}
            <div className="card p-6">
              <div className="markdown-content prose prose-slate dark:prose-invert max-w-none prose-headings:text-indigo-600 dark:prose-headings:text-indigo-400 prose-h3:text-lg prose-h3:font-semibold prose-h3:mt-6 prose-h3:mb-3 prose-p:leading-relaxed prose-li:my-1 prose-strong:text-indigo-700 dark:prose-strong:text-indigo-300">
                <ReactMarkdown>{analysis}</ReactMarkdown>
              </div>
            </div>

            {/* Chat Section */}
            <div className="card p-6">
              <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <Mic className="w-5 h-5 text-primary" />
                Ask Follow-up Questions
              </h3>

              {/* Chat Messages */}
              <div className="space-y-3 mb-4 max-h-80 overflow-y-auto">
                {chatMessages.map((msg, index) => (
                  <div
                    key={index}
                    className={`chat-bubble ${msg.role === "user" ? "user" : "assistant"}`}
                  >
                    {msg.role === "user" ? (
                      msg.content
                    ) : (
                      <div className="chat-markdown">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    )}
                  </div>
                ))}
                {isChatting && (
                  <div className="chat-bubble assistant flex items-center gap-2">
                    <div className="spinner" />
                    <span>Thinking...</span>
                  </div>
                )}
              </div>

              {/* Chat Input */}
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendChatMessage()}
                    placeholder="Ask a question about your results..."
                    className="w-full px-4 py-3 pr-12 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <button
                    onClick={toggleVoiceInput}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full transition-colors ${isListening
                      ? "text-red-500 bg-red-100 dark:bg-red-900/30"
                      : "text-gray-400 hover:text-primary"
                      }`}
                    title={isListening ? "Stop listening" : "Voice input"}
                  >
                    {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  </button>
                </div>
                <button
                  onClick={sendChatMessage}
                  disabled={!chatInput.trim() || isChatting}
                  className="btn-primary px-4"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Features Section */}
        {!analysis && !file && (
          <section className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 animate-slide-up">
            <div className="card p-6 text-center">
              <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center">
                <FileText className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
              </div>
              <h3 className="font-semibold text-lg mb-2">Upload Any Document</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                Lab reports, prescriptions, discharge summaries, and more
              </p>
            </div>

            <div className="card p-6 text-center">
              <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-cyan-100 dark:bg-cyan-900/30 flex items-center justify-center">
                <Heart className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
              </div>
              <h3 className="font-semibold text-lg mb-2">Simple Explanations</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                Complex medical terms explained in everyday language
              </p>
            </div>

            <div className="card p-6 text-center">
              <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                <Mic className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              </div>
              <h3 className="font-semibold text-lg mb-2">Voice Q&A</h3>
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                Ask follow-up questions using your voice
              </p>
            </div>
          </section>
        )}

        {/* Disclaimer */}
        <footer className="mt-12 text-center text-sm text-gray-500 dark:text-gray-400 pb-8">
          <p>
            ⚕️ CareCompanion AI is for educational purposes only.
            This is not medical advice. Always consult your healthcare provider for health concerns.
          </p>
          <p className="mt-2">
            Built with using Gemini 3 API for the Google DeepMind Hackathon
          </p>
        </footer>
      </div>
    </main>
  );
}

// TypeScript declarations for Web Speech API
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

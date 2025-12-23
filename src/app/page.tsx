"use client";

import { useState, useRef, useCallback, useEffect } from "react";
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

  // Loading messages
  const LOADING_MESSAGES = [
    "Reading your document...",
    "identifying medical terms...",
    "Checking lab values against standard ranges...",
    "Consulting medical knowledge base...",
    "Generating plain English explanation...",
    "Double-checking for accuracy...",
    "Almost there..."
  ];
  const [loadingMessageIndex, setLoadingMessageIndex] = useState(0);

  // Cycle loading messages
  const cycleLoadingMessage = useCallback(() => {
    setLoadingMessageIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isAnalyzing) {
      setLoadingMessageIndex(0);
      interval = setInterval(cycleLoadingMessage, 3000);
    }
    return () => clearInterval(interval);
  }, [isAnalyzing, cycleLoadingMessage]);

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
      // Removed setChatInput call here to prevent duplicates or errors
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
    <main className="min-h-screen pb-12">
      {/* Hero Section */}
      <header className="pt-20 pb-16 px-4 text-center">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center justify-center p-3 mb-6 rounded-full bg-white/30 backdrop-blur-md shadow-lg animate-slide-up">
            <Heart className="w-8 h-8 text-red-500 fill-red-500" />
          </div>
          <h1 className="text-5xl md:text-7xl font-bold mb-6 tracking-tight animate-slide-up" style={{ animationDelay: "0.1s" }}>
            CareCompanion <span className="gradient-text">AI</span>
          </h1>
          <p className="text-xl md:text-2xl text-gray-600 dark:text-gray-300 mb-8 max-w-2xl mx-auto leading-relaxed animate-slide-up" style={{ animationDelay: "0.2s" }}>
            Transform complex medical documents into <span className="text-primary font-semibold">simple, actionable insights</span>.
          </p>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 z-10 relative">
        {/* Error Display */}
        {error && (
          <div className="card bg-red-50/80 dark:bg-red-900/20 border-red-200 dark:border-red-800 p-4 mb-8 flex items-start gap-4 animate-slide-up shadow-lg shadow-red-500/10">
            <AlertCircle className="w-6 h-6 text-red-500 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="text-red-800 dark:text-red-200 font-semibold mb-1">Analysis Error</h3>
              <p className="text-red-600 dark:text-red-300">{error}</p>
            </div>
            <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Upload Section */}
        {!analysis && (
          <section className="animate-slide-up" style={{ animationDelay: "0.3s" }}>
            <div
              className={`upload-zone group ${isDragOver ? "drag-over" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => !isAnalyzing && fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
              />

              {isAnalyzing ? (
                <div className="py-12 space-y-6">
                  <div className="relative w-24 h-24 mx-auto">
                    <div className="absolute inset-0 rounded-full border-4 border-gray-200 dark:border-gray-700"></div>
                    <div className="absolute inset-0 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
                    <FileText className="absolute inset-0 m-auto w-8 h-8 text-primary animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-primary mb-2 animate-pulse">Analyzing...</h3>
                    <p className="text-gray-500 dark:text-gray-400 text-lg transition-all duration-500 h-8">
                      {LOADING_MESSAGES[loadingMessageIndex]}
                    </p>
                  </div>
                </div>
              ) : file ? (
                <div className="space-y-6 py-4">
                  <div className="relative inline-block group-hover:scale-105 transition-transform duration-300">
                    {preview ? (
                      <img
                        src={preview}
                        alt="Document preview"
                        className="max-h-64 mx-auto rounded-xl shadow-2xl ring-4 ring-white/50 dark:ring-white/10"
                      />
                    ) : (
                      <div className="w-24 h-24 mx-auto bg-gray-100 dark:bg-gray-800 rounded-xl flex items-center justify-center ring-4 ring-white/50">
                        <FileText className="w-12 h-12 text-primary" />
                      </div>
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); resetAnalysis(); }}
                      className="absolute -top-3 -right-3 p-2 bg-red-500 text-white rounded-full shadow-lg hover:bg-red-600 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <h3 className="text-xl font-semibold mb-1 truncate max-w-sm mx-auto">{file.name}</h3>
                    <p className="text-gray-500 mb-6">{(file.size / 1024 / 1024).toFixed(2)} MB</p>

                    <button
                      onClick={(e) => { e.stopPropagation(); analyzeDocument(); }}
                      className="btn-primary text-lg px-8 py-3 shadow-xl hover:shadow-2xl hover:shadow-primary/30"
                    >
                      Analyze Document
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-6 py-8">
                  <div className="w-24 h-24 mx-auto bg-indigo-50 dark:bg-indigo-900/30 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                    <Upload className="w-10 h-10 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold mb-2">Upload Medical Document</h3>
                    <p className="text-gray-500 dark:text-gray-400 max-w-sm mx-auto">
                      Drag & drop your lab report, prescription, or summary here<br />
                      <span className="text-sm opacity-75">(PDF, JPG, PNG supported)</span>
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Analysis Results */}
        {analysis && !isAnalyzing && (
          <section className="animate-slide-up space-y-8">
            <div className="flex items-center justify-between bg-white/50 dark:bg-gray-800/50 backdrop-blur-md p-4 rounded-2xl border border-white/20 shadow-sm">
              <h2 className="text-2xl font-bold flex items-center gap-2">
                <span className="w-2 h-8 bg-gradient-to-b from-primary to-secondary rounded-full"></span>
                Analysis Results
              </h2>
              <button
                onClick={resetAnalysis}
                className="px-4 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors flex items-center gap-2 font-medium"
              >
                <Upload className="w-4 h-4" />
                Upload New
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
              {/* Main Analysis */}
              <div className="lg:col-span-3 space-y-8">
                <div className="card p-8 shadow-xl shadow-primary/5">
                  <div className="markdown-content prose prose-lg dark:prose-invert max-w-none">
                    <ReactMarkdown>{analysis}</ReactMarkdown>
                  </div>
                </div>
              </div>

              {/* Sidebar: Preview & Chat */}
              <div className="lg:col-span-2 space-y-6">
                {preview && (
                  <div className="card p-4 bg-white/40 dark:bg-black/20">
                    <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3 ml-1">Original Document</h3>
                    <img
                      src={preview}
                      alt="Analyzed document"
                      className="w-full rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm cursor-pointer hover:opacity-90 transition-opacity"
                    />
                  </div>
                )}

                <div className="card p-0 overflow-hidden flex flex-col h-[750px] shadow-2xl shadow-primary/10">
                  <div className="p-5 bg-gradient-to-r from-primary to-primary-dark text-white">
                    <h3 className="text-xl font-bold flex items-center gap-2">
                      <Mic className="w-6 h-6" />
                      AI Health Assistant
                    </h3>
                    <p className="text-sm text-indigo-100 mt-1 opacity-90">Ask follow-up questions about your results</p>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/50 dark:bg-gray-900/50">
                    {chatMessages.length === 0 && (
                      <div className="text-center text-gray-400 py-8">
                        <p className="text-sm">Try asking:</p>
                        <ul className="mt-2 space-y-2 text-xs">
                          <li className="bg-white dark:bg-gray-800 p-2 rounded-lg cursor-pointer hover:text-primary transition-colors" onClick={() => setChatInput("What do these abnormal values mean?")}>
                            "What do these abnormal values mean?"
                          </li>
                          <li className="bg-white dark:bg-gray-800 p-2 rounded-lg cursor-pointer hover:text-primary transition-colors" onClick={() => setChatInput("Is this contagious?")}>
                            "Is this contagious?"
                          </li>
                        </ul>
                      </div>
                    )}

                    {chatMessages.map((msg, index) => (
                      <div
                        key={index}
                        className={`max-w-[85%] rounded-2xl p-3 ${msg.role === "user"
                          ? "ml-auto bg-primary text-white rounded-br-none shadow-md shadow-primary/20"
                          : "mr-auto bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-bl-none shadow-sm"
                          }`}
                      >
                        {msg.role === "user" ? (
                          <p className="text-sm">{msg.content}</p>
                        ) : (
                          <div className="prose prose-sm dark:prose-invert max-w-none">
                            <ReactMarkdown>{msg.content}</ReactMarkdown>
                          </div>
                        )}
                      </div>
                    ))}
                    {isChatting && (
                      <div className="mr-auto bg-white dark:bg-gray-800 rounded-2xl rounded-bl-none p-4 border border-gray-100 dark:border-gray-700 shadow-sm">
                        <div className="flex gap-1.5">
                          <div className="w-2 h-2 bg-primary/40 rounded-full animate-bounce"></div>
                          <div className="w-2 h-2 bg-primary/60 rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></div>
                          <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: "0.4s" }}></div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="p-4 bg-white dark:bg-gray-800 border-t border-gray-100 dark:border-gray-700">
                    <div className="relative flex items-center gap-2">
                      <button
                        onClick={toggleVoiceInput}
                        className={`p-3 rounded-full transition-all duration-300 ${isListening
                          ? "bg-red-500 text-white animate-pulse shadow-lg shadow-red-500/30"
                          : "bg-gray-100 dark:bg-gray-700 text-gray-500 hover:bg-primary/10 hover:text-primary"
                          }`}
                        title={isListening ? "Stop listening" : "Start voice input"}
                      >
                        {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                      </button>

                      <div className="flex-1 relative">
                        <input
                          type="text"
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendChatMessage()}
                          placeholder="Type your question..."
                          className="w-full pl-4 pr-10 py-3 rounded-xl bg-gray-50 dark:bg-gray-900 border-none focus:ring-2 focus:ring-primary/50 transition-shadow"
                        />
                      </div>

                      <button
                        onClick={sendChatMessage}
                        disabled={!chatInput.trim() || isChatting}
                        className="p-3 bg-primary text-white rounded-xl shadow-lg shadow-primary/20 hover:bg-primary-dark disabled:opacity-50 disabled:shadow-none transition-all"
                      >
                        <Send className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Features Grid */}
        {!analysis && !file && (
          <section className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-8 animate-slide-up" style={{ animationDelay: "0.4s" }}>
            {[
              { icon: FileText, title: "Universal Analysis", desc: "Instantly process lab reports, prescriptions, and summaries.", color: "bg-indigo-500" },
              { icon: Heart, title: "Patient-First", desc: "Complex medical jargon translated into plain, comforting English.", color: "bg-pink-500" },
              { icon: Mic, title: "Voice Interaction", desc: "Have a natural conversation about your health results.", color: "bg-emerald-500" }
            ].map((feature, i) => (
              <div key={i} className="card p-8 group hover:-translate-y-2 transition-transform duration-300">
                <div className={`w-14 h-14 rounded-2xl ${feature.color} bg-opacity-10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300`}>
                  <feature.icon className={`w-7 h-7 text-${feature.color.split('-')[1]}-500`} />
                </div>
                <h3 className="text-xl font-bold mb-3">{feature.title}</h3>
                <p className="text-gray-500 leading-relaxed">{feature.desc}</p>
              </div>
            ))}
          </section>
        )}

        <footer className="mt-24 pb-8 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400 text-sm font-medium border border-yellow-200 dark:border-yellow-800/30 mb-6">
            <AlertCircle className="w-4 h-4" />
            <span>Educational Use Only • Not Medical Advice</span>
          </div>
          <p className="text-gray-400 text-sm">
            Built with ❤️ for Google DeepMind Gemini 3 Hackathon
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

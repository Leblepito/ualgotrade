"use client";

import { useState, useCallback } from "react";

interface StrategyCodePreviewProps {
  pythonCode: string;
  jsCode: string;
}

type TabId = "python" | "javascript";

const KEYWORD_COLORS: Record<string, string> = {
  python: "#ff79c6",
  javascript: "#ff79c6",
};

function highlightCode(code: string, lang: TabId): string {
  let escaped = code
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Strings
  escaped = escaped.replace(
    /(["'`])(?:(?=(\\?))\2.)*?\1/g,
    '<span style="color:#f1fa8c">$&</span>',
  );

  // Comments
  escaped = escaped.replace(
    /(#.*$|\/\/.*$)/gm,
    '<span style="color:#6272a4">$&</span>',
  );

  // Numbers
  escaped = escaped.replace(
    /\b(\d+\.?\d*)\b/g,
    '<span style="color:#bd93f9">$&</span>',
  );

  // Keywords
  const pyKeywords = "def|class|import|from|return|if|elif|else|for|while|in|not|and|or|True|False|None|self|async|await|try|except|finally|with|as|yield|lambda|pass|break|continue";
  const jsKeywords = "const|let|var|function|return|if|else|for|while|class|import|from|export|default|async|await|try|catch|finally|new|this|true|false|null|undefined|typeof|instanceof";

  const keywords = lang === "python" ? pyKeywords : jsKeywords;
  const kwColor = KEYWORD_COLORS[lang] || "#ff79c6";
  escaped = escaped.replace(
    new RegExp(`\\b(${keywords})\\b`, "g"),
    `<span style="color:${kwColor}">$&</span>`,
  );

  // Function calls
  escaped = escaped.replace(
    /\b([a-zA-Z_]\w*)(?=\()/g,
    '<span style="color:#50fa7b">$&</span>',
  );

  return escaped;
}

export default function StrategyCodePreview({ pythonCode, jsCode }: StrategyCodePreviewProps) {
  const [activeTab, setActiveTab] = useState<TabId>("python");
  const [copied, setCopied] = useState(false);

  const code = activeTab === "python" ? pythonCode : jsCode;

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  }, [code]);

  const tabs: { id: TabId; label: string }[] = [
    { id: "python", label: "Python" },
    { id: "javascript", label: "JavaScript" },
  ];

  if (!pythonCode && !jsCode) {
    return (
      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-6 flex items-center justify-center min-h-[200px]">
        <p className="text-slate-500 text-sm">Code will appear here after generation...</p>
      </div>
    );
  }

  return (
    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden">
      {/* Tabs + Copy */}
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2">
        <div className="flex gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id); setCopied(false); }}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                activeTab === tab.id
                  ? "bg-[#00f0ff]/10 text-[#00f0ff]"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white rounded-lg border border-white/[0.06] hover:border-white/[0.12] transition-colors"
        >
          {copied ? (
            <>
              <svg className="w-3.5 h-3.5 text-[#00ff88]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Copied
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9.75a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
              </svg>
              Copy
            </>
          )}
        </button>
      </div>

      {/* Code */}
      <div className="overflow-auto max-h-[500px]">
        <pre className="p-4 text-sm leading-relaxed">
          <code
            className="font-mono"
            dangerouslySetInnerHTML={{ __html: highlightCode(code, activeTab) }}
          />
        </pre>
      </div>
    </div>
  );
}

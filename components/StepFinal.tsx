import React, { useState } from 'react';
import { Step, AppState, Resource, Strategy, ProposalVersion } from '../types';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { marked } from 'marked';
import { Download, Copy, Check, FileText, ArrowLeft, Star } from 'lucide-react';

interface Props {
  appState: AppState;
  onRestart: () => void;
}

export const StepFinal: React.FC<Props> = ({ appState, onRestart }) => {
  const [copied, setCopied] = useState(false);
  const currentProposal = appState.proposalVersions.find(v => v.id === appState.currentProposalVersionId);
  const content = currentProposal?.content || "";

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadMD = () => {
    console.log("Markdown download triggered");
    try {
      const projectName = appState.strategies.find(s=>s.id === appState.selectedStrategyId)?.config.projectName || 'ux_proposal';
      const safeFileName = projectName.replace(/[/\\?%*:|"<>]/g, '-');
      
      const blob = new Blob(['\ufeff', content], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `${safeFileName}.md`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 100);
      console.log("Download initiated for:", safeFileName);
    } catch (err) {
      console.error("MD Download Error:", err);
      alert("파일 다운로드 중 오류가 발생했습니다.");
    }
  };

  const handleDownloadDoc = () => {
    console.log("DOC download triggered");
    try {
      // Generate styled HTML from Markdown (Sync check)
      const bodyHtml = marked.parse(content, { gfm: true, breaks: true });
      const cleanHtml = typeof bodyHtml === 'string' ? bodyHtml : (bodyHtml as any).innerHTML || '';

      const projectName = appState.strategies.find(s=>s.id === appState.selectedStrategyId)?.config.projectName || 'ux_proposal';
      const safeFileName = projectName.replace(/[/\\?%*:|"<>]/g, '-');
      
      const htmlContent = `
        <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
        <head>
          <meta charset="utf-8">
          <style>
            body { 
              font-family: 'Malgun Gothic', 'Apple SD Gothic Neo', 'Segoe UI', sans-serif; 
              line-height: 1.8; 
              color: #334155; 
              padding: 50pt;
            }
            h1 { color: #0f172a; font-size: 28pt; border-bottom: 3pt solid #4f46e5; padding-bottom: 10pt; margin-bottom: 30pt; font-weight: bold; }
            h2 { color: #1e293b; font-size: 20pt; border-left: 6pt solid #4f46e5; padding-left: 15pt; margin-top: 40pt; margin-bottom: 20pt; font-weight: bold; }
            h3 { color: #4f46e5; font-size: 16pt; margin-top: 30pt; margin-bottom: 15pt; font-weight: bold; }
            p { margin-bottom: 15pt; text-align: justify; font-size: 11pt; color: #475569; }
            table { border-collapse: collapse; width: 100%; margin: 25pt 0; border: 1pt solid #e2e8f0; }
            th { background-color: #f8fafc; color: #1e1b4b; font-weight: bold; border: 1pt solid #e2e8f0; padding: 12pt; text-align: left; }
            td { border: 1pt solid #e2e8f0; padding: 12pt; vertical-align: top; color: #475569; }
            blockquote { border-left: 4pt solid #4f46e5; padding: 15pt 20pt; background-color: #f1f5f9; font-style: italic; margin: 25pt 0; }
          </style>
        </head>
        <body>
          <div class="content">
            ${cleanHtml}
          </div>
          <div style="margin-top: 50pt; border-top: 1pt solid #e2e8f0; padding-top: 20pt; font-size: 9pt; color: #94a3b8;">
            <p>UX Proposal Agent | Generated on ${new Date().toLocaleDateString()}</p>
          </div>
        </body>
        </html>
      `;

      const blob = new Blob(['\ufeff', htmlContent], { type: 'application/msword;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `${safeFileName}.doc`;
      document.body.appendChild(a);
      a.click();
      
      setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, 100);
      console.log("DOC download initiated");
    } catch (err) {
      console.error("DOC Download Error:", err);
      alert("Word 문서 생성 중 오류가 발생했습니다.");
    }
  };

  return (
    <div className="h-full flex flex-col gap-6 animate-fade-in font-sans">
      {/* Header Actions */}
      <div className="flex flex-col md:flex-row justify-between items-center glass-panel p-6 rounded-3xl shadow-lg gap-4">
        <div className="flex items-center gap-5">
          <div className="p-4 bg-gradient-to-br from-green-400 to-emerald-600 rounded-2xl text-white shadow-lg shadow-green-500/30">
            <Star size={32} fill="currentColor" strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">제안서 완성!</h2>
            <p className="text-slate-500 font-medium mt-1">AI가 작성한 제안서가 준비되었습니다. 원하는 형식으로 내보내세요.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 justify-center">
          <button 
            onClick={handleCopy}
            className="flex items-center gap-2 px-5 py-3 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-xl transition-all shadow-sm hover:shadow-md active:scale-95"
          >
            {copied ? <Check size={18} className="text-green-600" /> : <Copy size={18} />}
            {copied ? '복사됨' : '텍스트 복사'}
          </button>
          
          <button 
            onClick={handleDownloadMD}
            className="flex items-center gap-2 px-5 py-3 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl transition-all shadow-lg active:scale-95"
          >
            <Download size={18} />
            Markdown
          </button>
          <button 
            onClick={handleDownloadDoc}
            className="flex items-center gap-2 px-5 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-blue-500/30 active:scale-95"
          >
            <FileText size={18} />
            Word 문서
          </button>
        </div>
      </div>

      {/* Document Viewer (Paper UI) */}
      <div className="flex-1 bg-slate-200/60 rounded-3xl overflow-hidden flex flex-col shadow-inner border border-slate-200/50 relative">
        <div className="absolute top-0 left-0 right-0 h-6 bg-gradient-to-b from-black/5 to-transparent z-10 pointer-events-none"></div>
        
        <div className="flex-1 overflow-y-auto p-4 md:p-8 lg:p-12 scroll-smooth">
          <div className="max-w-[210mm] mx-auto bg-white shadow-2xl min-h-[297mm] p-10 md:p-16 rounded-sm relative animate-fade-in-up">
             {/* Document Header Decoration */}
             <div className="absolute top-0 right-0 p-8 opacity-10">
                <FileText size={100} className="text-slate-900"/>
             </div>

             <div className="prose prose-slate max-w-none">
                <ReactMarkdown
                   remarkPlugins={[remarkGfm]}
                   components={{
                    h1: ({node, ...props}) => <h1 className="text-4xl font-extrabold text-slate-900 mb-8 pb-4 border-b-4 border-slate-900 leading-tight tracking-tight" {...props} />,
                    h2: ({node, ...props}) => <h2 className="text-2xl font-bold text-slate-800 mt-12 mb-6 flex items-center gap-3 border-l-4 border-indigo-600 pl-4" {...props} />,
                    h3: ({node, ...props}) => <h3 className="text-xl font-bold text-indigo-700 mt-8 mb-4 flex items-center gap-2" {...props} >
                      <div className="w-2 h-2 rounded-full bg-indigo-500"></div>
                      {props.children}
                    </h3>,
                    p: ({node, ...props}) => <p className="text-[15px] text-slate-700 leading-8 mb-5 text-justify" {...props} />,
                    ul: ({node, ...props}) => <ul className="list-disc list-outside ml-6 space-y-2 mb-6 text-slate-700 marker:text-indigo-500" {...props} />,
                    ol: ({node, ...props}) => <ol className="list-decimal list-outside ml-6 space-y-2 mb-6 text-slate-700 marker:text-indigo-600 font-bold" {...props} />,
                    li: ({node, ...props}) => <li className="pl-1" {...props} />,
                    strong: ({node, ...props}) => <strong className="font-extrabold text-slate-900 bg-indigo-50 px-1 py-0.5 rounded box-decoration-clone" {...props} />,
                    blockquote: ({node, ...props}) => <blockquote className="border-l-4 border-indigo-500 pl-6 py-2 my-8 bg-slate-50 text-slate-600 italic rounded-r-lg" {...props} />,
                    table: ({node, ...props}) => (
                      <div className="overflow-x-auto my-10 rounded-xl border border-slate-200 shadow-sm">
                        <table className="min-w-full text-sm text-left divide-y divide-slate-200" {...props} />
                      </div>
                    ),
                    thead: ({node, ...props}) => <thead className="bg-slate-100 text-slate-700 font-bold uppercase tracking-wider text-xs" {...props} />,
                    tbody: ({node, ...props}) => <tbody className="divide-y divide-slate-100 bg-white" {...props} />,
                    tr: ({node, ...props}) => <tr className="hover:bg-slate-50 transition-colors" {...props} />,
                    th: ({node, ...props}) => <th className="px-6 py-4 font-extrabold text-slate-800" {...props} />,
                    td: ({node, ...props}) => <td className="px-6 py-4 text-slate-600 align-top leading-relaxed" {...props} />,
                    hr: ({node, ...props}) => <hr className="my-10 border-slate-200" {...props} />,
                   }}
                >
                  {content}
                </ReactMarkdown>
             </div>

             {/* Document Footer */}
             <div className="mt-24 pt-8 border-t-2 border-slate-100 flex justify-between items-center">
                 <div className="flex flex-col gap-1">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">UX Proposal</span>
                    <span className="text-[10px] text-slate-300 font-mono">CONFIDENTIAL DOCUMENT</span>
                 </div>
                 <div className="flex flex-col items-end gap-1">
                    <span className="text-xs font-bold text-slate-400">Generated by AI Agent</span>
                    <span className="text-[10px] text-slate-300 font-mono">{new Date().toLocaleDateString()}</span>
                 </div>
             </div>
          </div>
        </div>
      </div>
      
      <div>
          <button onClick={onRestart} className="flex items-center gap-2 text-slate-500 hover:text-indigo-600 font-bold transition-colors px-4 py-2 hover:bg-slate-100 rounded-lg">
              <ArrowLeft size={20} /> 새 프로젝트 시작
          </button>
      </div>
    </div>
  );
};
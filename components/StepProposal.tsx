import React, { useState, useEffect } from 'react';
import { AppState, ProposalVersion } from '../types';
import { generateProposal } from '../services/geminiService';
import { Loader2, Send, Undo2, ChevronRight, Edit3, FileText, CheckCircle2, History, AlertTriangle, X } from 'lucide-react';

interface Props {
  appState: AppState;
  setAppState: React.Dispatch<React.SetStateAction<AppState>>;
  onNext: () => void;
  onBack: () => void;
}

export const StepProposal: React.FC<Props> = ({ appState, setAppState, onNext, onBack }) => {
  const [refineInput, setRefineInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [localContent, setLocalContent] = useState('');
  const [error, setError] = useState<string | null>(null);
  
  const currentStrategy = appState.strategies.find(s => s.id === appState.selectedStrategyId);
  const currentProposal = appState.proposalVersions.find(v => v.id === appState.currentProposalVersionId);

  useEffect(() => {
    if (currentProposal) {
      setLocalContent(currentProposal.content);
    }
  }, [currentProposal?.id]);

  useEffect(() => {
    if (appState.proposalVersions.length === 0 && currentStrategy && !isLoading) {
      handleGenerate("Initial Draft");
    }
  }, []);

  const handleGenerate = async (note: string, refinement?: string) => {
    if (!currentStrategy) return;
    setIsLoading(true);
    setError(null);
    try {
      const content = await generateProposal(currentStrategy.content, refinement, currentProposal?.content, appState.creativity);
      const newVersion: ProposalVersion = { id: Date.now().toString(), content, note, createdAt: Date.now() };
      setAppState(prev => ({ ...prev, proposalVersions: [newVersion, ...prev.proposalVersions], currentProposalVersionId: newVersion.id }));
      setRefineInput('');
    } catch (error: any) { 
        console.error(error); 
        setError(error.message || "제안서 생성 중 오류가 발생했습니다.");
    } finally { setIsLoading(false); }
  };

  const saveManualEdits = () => {
    if (!localContent || localContent === currentProposal?.content) return;
    const newVersion: ProposalVersion = { id: Date.now().toString(), content: localContent, note: "Manual Edit", createdAt: Date.now() };
    setAppState(prev => ({ ...prev, proposalVersions: [newVersion, ...prev.proposalVersions], currentProposalVersionId: newVersion.id }));
  };

  return (
    <div className="h-full flex gap-6 animate-fade-in relative">
      {/* Error Toast */}
      {error && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 glass-panel border-l-4 border-red-500 p-4 flex items-center gap-3 shadow-2xl animate-fade-in-down max-w-lg">
           <AlertTriangle className="text-red-500 shrink-0" />
           <p className="text-sm text-red-700 font-medium">{error}</p>
           <button onClick={() => setError(null)} className="ml-auto text-slate-400 hover:text-slate-600"><X size={18}/></button>
        </div>
      )}

      {/* Main Editor Area */}
      <div className="flex-1 flex flex-col glass-panel rounded-3xl overflow-hidden shadow-2xl relative">
        <div className="p-5 border-b border-slate-200/50 bg-white/50 backdrop-blur-md flex justify-between items-center z-10">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-purple-500 to-indigo-500 rounded-lg text-white shadow-lg shadow-indigo-500/20">
              <FileText size={20} />
            </div>
            <div>
               <h2 className="font-bold text-xl text-slate-800">제안서 에디터</h2>
               <p className="text-xs text-slate-500 font-medium">최종 제안 내용을 다듬고 완성하세요.</p>
            </div>
          </div>
          <button 
            onClick={saveManualEdits}
            disabled={localContent === currentProposal?.content}
            className="text-xs font-bold bg-white border border-slate-200 px-4 py-2 rounded-xl hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 transition-all disabled:opacity-50"
          >
            편집 저장
          </button>
        </div>
        
        <div className="flex-1 relative bg-white/40">
           {isLoading && (
            <div className="absolute inset-0 bg-white/80 z-20 flex flex-col items-center justify-center backdrop-blur-sm">
              <Loader2 className="animate-spin text-indigo-600 mb-4" size={48} />
              <p className="text-slate-800 font-bold text-lg">제안서 작성 중...</p>
              <p className="text-slate-500 text-sm">전략을 설득력 있는 제안서로 변환하고 있습니다.</p>
            </div>
           )}
           <textarea
             className="w-full h-full p-10 resize-none outline-none font-mono text-sm text-slate-800 leading-loose bg-transparent"
             value={localContent}
             onChange={(e) => setLocalContent(e.target.value)}
             placeholder={isLoading ? "" : "제안서 생성을 시작하려면 AI에게 요청하거나 잠시 기다려주세요..."}
           />
        </div>

        {/* AI Refine Bar */}
        <div className="p-5 bg-white/80 backdrop-blur-md border-t border-slate-200/50 flex gap-3">
          <input 
            type="text" 
            value={refineInput}
            onChange={(e) => setRefineInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && refineInput && handleGenerate("Refined by AI", refineInput)}
            placeholder="AI에게 수정 요청 (예: '도입부를 더 강렬하게', 'ROI 중심으로')"
            className="glass-input flex-1 px-5 py-3 rounded-xl text-sm font-medium"
          />
          <button
            onClick={() => handleGenerate("Refined by AI", refineInput)}
            disabled={!refineInput || isLoading}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white px-5 rounded-xl transition-all shadow-lg shadow-indigo-500/30 font-bold"
          >
            <Send size={18} />
          </button>
        </div>
      </div>

      {/* Right Sidebar: History & Actions */}
      <div className="w-80 flex flex-col gap-4">
        <div className="flex-1 glass-panel rounded-2xl overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-200/50 bg-white/50 font-bold text-slate-700 flex items-center gap-2">
            <History size={16} /> 버전 기록
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-white/30">
            {appState.proposalVersions.map(v => (
               <div 
                 key={v.id}
                 onClick={() => setAppState(prev => ({ ...prev, currentProposalVersionId: v.id }))}
                 className={`p-4 rounded-xl cursor-pointer border transition-all ${
                   v.id === appState.currentProposalVersionId 
                     ? 'bg-white border-indigo-200 shadow-md shadow-indigo-100' 
                     : 'bg-white/50 border-transparent hover:bg-white hover:shadow-sm'
                 }`}
               >
                 <div className="flex justify-between items-start mb-2">
                   <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${v.note.includes('Initial') ? 'bg-blue-100 text-blue-700' : 'bg-slate-200 text-slate-600'}`}>
                     v.{v.id.slice(-4)}
                   </span>
                   <span className="text-[10px] text-slate-400 font-mono">
                     {new Date(v.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                   </span>
                 </div>
                 <p className="text-sm font-bold text-slate-800">{v.note}</p>
                 <p className="text-xs text-slate-500 mt-1 line-clamp-1">{v.content.substring(0, 40)}...</p>
               </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <button
            onClick={onBack}
            className="w-full py-3 text-slate-600 bg-white hover:bg-slate-50 rounded-xl transition-all font-bold shadow-sm"
          >
            전략 수립으로 이동
          </button>
          <button
            onClick={onNext}
            disabled={!currentProposal}
            className="w-full py-4 bg-gradient-to-r from-emerald-500 to-green-600 hover:scale-105 active:scale-95 text-white rounded-xl font-bold shadow-xl shadow-green-500/30 transition-all flex justify-center items-center gap-2"
          >
            최종 확정 및 내보내기
            <CheckCircle2 size={20} />
          </button>
        </div>
      </div>
    </div>
  );
};
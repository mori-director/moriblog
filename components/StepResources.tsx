import React, { useState, useRef } from 'react';
import { Resource } from '../types';
import { analyzeResource } from '../services/geminiService';
import { Plus, Trash2, Upload, CheckCircle, Circle, Lightbulb, Loader2, FileUp, Notebook, FileType, Settings2, X, Check, ArrowRight, FileText } from 'lucide-react';

declare const google: any;

interface Props {
  resources: Resource[];
  setResources: React.Dispatch<React.SetStateAction<Resource[]>>;
  chunkSize: number;
  setChunkSize: (size: number) => void;
  creativity: number;
  setCreativity: (val: number) => void;
  onNext: () => void;
}

// ... (Interfaces remain the same)
interface GoogleUser {
  name: string;
  email: string;
  picture: string;
  accessToken: string;
}

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
}

const MOCK_NOTEBOOKS = [
  { 
    id: 'nb-1', 
    title: 'Q3 Market Research (Mock)', 
    sourceCount: 5, 
    lastModified: '2 hours ago', 
    content: 'FULL CONTENT: Q3 Market Research.\n\nKey Findings:\n1. Gen Z prefers mobile-first experiences.\n2. Social proof is a critical decision factor.\n3. Fast load times correlate directly with conversion.\n\n(Simulated content import from NotebookLM)' 
  },
  { 
    id: 'nb-2', 
    title: 'Competitor Analysis - Fintech (Mock)', 
    sourceCount: 12, 
    lastModified: '1 day ago', 
    content: 'FULL CONTENT: Competitor Analysis.\n\nRobinhood:\n- Gamification elements are strong.\n- Simplified onboarding flow.\n\nRevolut:\n- Feature density is high but organized.\n- Strong use of travel metaphors.\n\n(Simulated content import from NotebookLM)' 
  }
];

export const StepResources: React.FC<Props> = ({ 
  resources, 
  setResources, 
  chunkSize, 
  setChunkSize, 
  creativity, 
  setCreativity, 
  onNext 
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [viewingInsightResourceId, setViewingInsightResourceId] = useState<string | null>(null);
  const [newResTitle, setNewResTitle] = useState('');
  const [newResContent, setNewResContent] = useState('');
  const [pendingFile, setPendingFile] = useState<{title: string, content: string, type: 'file'} | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const viewingInsightResource = resources.find(r => r.id === viewingInsightResourceId) || null;

  // Helper to add resource and trigger analysis
  const addResource = (title: string, content: string, type: 'text' | 'file' | 'notebooklm') => {
    const newResource: Resource = {
      id: Date.now().toString(),
      title,
      content,
      isSelected: true,
      type,
      createdAt: Date.now(),
      isAnalyzing: true 
    };
    
    setResources(prev => [...prev, newResource]);
    
    // Trigger analysis logic
    analyzeResource(content, { temperature: creativity, chunkSize }).then(insight => {
        setResources(prev => prev.map(r => r.id === newResource.id ? { ...r, isAnalyzing: false, insight } : r));
    });
  };

  const handleManualAdd = () => {
    if (!newResTitle.trim()) return;
    addResource(newResTitle, newResContent, 'text');
    setNewResTitle('');
    setNewResContent('');
    setIsModalOpen(false);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      let content = e.target?.result as string;
      // Basic check to see if it's a binary file we are treating as text
      if (file.type.includes('pdf')) {
         const header = `[File: ${file.name}] \n(Note: Binary file content uploaded. AI will analyze available text data or metadata.)\n\n`;
         content = header + content.substring(0, 5000); 
      }
      setPendingFile({ title: file.name, content, type: 'file' });
      setIsSettingsModalOpen(true);
    };
    
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const confirmFileAdd = () => {
    if (pendingFile) {
      addResource(pendingFile.title, pendingFile.content, pendingFile.type);
      setPendingFile(null);
      setIsSettingsModalOpen(false);
    }
  };

  const toggleSelection = (id: string) => {
    setResources(prev => prev.map(r => r.id === id ? { ...r, isSelected: !r.isSelected } : r));
  };

  const deleteResource = (id: string) => {
    setResources(prev => prev.filter(r => r.id !== id));
  };

  const selectedCount = resources.filter(r => r.isSelected).length;

  // Reusable Settings Control UI
  const SettingsControls = () => (
    <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200/60 mb-6 shadow-inner">
      <div className="flex items-center gap-2 mb-4 text-sm font-bold text-slate-800">
        <Settings2 size={16} className="text-indigo-600" />
        AI 분석 설정 (AI Analysis Settings)
      </div>
      
      <div className="space-y-6">
        <div>
          <div className="flex justify-between items-center mb-2.5">
             <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Chunk Size</label>
             <span className="text-xs font-mono bg-white px-2 py-0.5 rounded border border-slate-200 shadow-sm text-indigo-600 font-bold">{chunkSize}</span>
          </div>
          <input
            type="range"
            min="1000"
            max="8000"
            step="500"
            value={chunkSize}
            onChange={(e) => setChunkSize(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />
        </div>

        <div>
          <div className="flex justify-between items-center mb-2.5">
             <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Creativity</label>
             <span className="text-xs font-mono bg-white px-2 py-0.5 rounded border border-slate-200 shadow-sm text-purple-600 font-bold">{creativity.toFixed(1)}</span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.1"
            value={creativity}
            onChange={(e) => setCreativity(Number(e.target.value))}
            className="w-full accent-purple-600"
          />
           <div className="flex justify-between text-[9px] text-slate-400 mt-1.5 font-bold tracking-widest uppercase">
             <span>Precise</span>
             <span>Creative</span>
           </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-full flex flex-col gap-6">
      {/* Header Area */}
      <div className="flex justify-between items-end mb-2">
        <div>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">자료 관리 (Resource Management)</h2>
          <p className="text-slate-500 mt-1 font-medium">RFP, 가이드라인 등 전략 수립에 필요한 자료를 업로드하세요.</p>
        </div>
        <div className="flex gap-3">
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept=".pdf"
              onChange={handleFileUpload}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="glass-panel px-5 py-2.5 rounded-xl hover:bg-white text-slate-700 font-semibold flex items-center gap-2 transition-all shadow-sm hover:shadow-md active:scale-95"
            >
              <FileUp size={18} />
              파일 업로드
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-indigo-600/90 hover:bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-semibold flex items-center gap-2 transition-all shadow-lg shadow-indigo-500/30 active:scale-95 backdrop-blur-sm"
            >
              <Plus size={18} />
              직접 입력
            </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex gap-6">
        {/* Main List - Glass Cards */}
        <div className="flex-1 overflow-y-auto pr-2 space-y-4">
          {resources.length === 0 ? (
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="h-64 border-2 border-dashed border-slate-300/60 rounded-2xl flex flex-col items-center justify-center text-slate-400 bg-white/30 hover:bg-white/50 hover:border-indigo-400 transition-all cursor-pointer group backdrop-blur-sm"
            >
              <div className="bg-white p-5 rounded-full mb-4 shadow-md group-hover:scale-110 transition-transform">
                <Upload className="text-indigo-500" size={32} />
              </div>
              <h3 className="text-xl font-bold text-slate-600">파일을 드래그하거나 클릭하여 업로드</h3>
              <p className="text-sm mt-1 opacity-70">현재 PDF만 지원하고 있습니다.</p>
            </div>
          ) : (
            resources.map(res => (
              <div 
                key={res.id} 
                className={`group flex flex-col gap-3 p-5 rounded-2xl border transition-all duration-300 relative overflow-hidden backdrop-blur-md ${
                  res.isSelected 
                    ? 'bg-white/90 border-indigo-200 shadow-lg shadow-indigo-100/50' 
                    : 'bg-white/60 border-white/50 hover:bg-white/80 hover:shadow-md'
                }`}
              >
                {/* Selection Indicator Bar */}
                {res.isSelected && <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-indigo-500"></div>}

                <div className="flex items-start gap-4">
                    <button onClick={() => toggleSelection(res.id)} className="mt-1 transition-colors">
                      {res.isSelected 
                        ? <CheckCircle className="text-indigo-600 fill-indigo-100" size={24} /> 
                        : <Circle className="text-slate-300 group-hover:text-slate-400" size={24} />
                      }
                    </button>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${res.type === 'file' ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-600'}`}>
                           {res.type === 'file' ? <FileType size={18} /> : <FileText size={18} />}
                        </div>
                        <h3 className="font-bold text-lg text-slate-900 truncate">{res.title}</h3>
                      </div>
                      <div className="mt-2 flex gap-3 text-xs font-medium text-slate-500">
                          <span className="uppercase tracking-wide">{res.type}</span>
                          <span className="w-px h-3 bg-slate-300 self-center"></span>
                          <span>{res.content.length.toLocaleString()} characters</span>
                          <span className="w-px h-3 bg-slate-300 self-center"></span>
                          <span>{new Date(res.createdAt).toLocaleTimeString()}</span>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                       <button 
                        onClick={() => setViewingInsightResourceId(res.id)}
                        className={`text-xs px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition-all border ${
                          res.isAnalyzing 
                            ? 'bg-amber-50 text-amber-600 border-amber-100' 
                            : 'bg-indigo-50 text-indigo-600 border-indigo-100 hover:bg-indigo-100'
                        }`}
                      >
                        {res.isAnalyzing ? <Loader2 size={14} className="animate-spin" /> : <Lightbulb size={14} />}
                        {res.isAnalyzing ? "분석 중..." : "AI 분석 보기"}
                      </button>

                      <button 
                        onClick={() => deleteResource(res.id)}
                        className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Status Panel - Glass Style */}
        <div className="w-80 shrink-0 flex flex-col gap-4">
          <div className="glass-panel p-6 rounded-2xl">
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
              <CheckCircle size={18} className="text-green-500"/>
              선택 상태 (Status)
            </h3>
            
            <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200/50 mb-4 shadow-inner">
              <div className="flex justify-between items-center mb-3">
                <span className="text-sm font-bold text-slate-600 uppercase tracking-tight">활성 자료</span>
                <span className="font-extrabold text-2xl text-indigo-600">{selectedCount}</span>
              </div>
              <div className="w-full bg-slate-200/60 rounded-full h-3 p-0.5 border border-slate-300/30">
                <div 
                  className="bg-gradient-to-r from-indigo-500 to-purple-500 h-full rounded-full transition-all duration-700 shadow-[0_0_12px_rgba(79,70,229,0.3)]" 
                  style={{ width: `${Math.min((selectedCount / (resources.length || 1)) * 100, 100)}%` }}
                ></div>
              </div>
            </div>
            
            <div className="text-xs text-slate-400 leading-relaxed">
              분석에 포함할 자료를 선택했는지 확인하세요. 선택되지 않은 자료는 AI 전략 수립 컨텍스트에서 제외됩니다.
            </div>
          </div>

          <button
            onClick={onNext}
            disabled={selectedCount === 0}
            className="w-full mt-auto bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 disabled:cursor-not-allowed text-white py-4 rounded-2xl font-bold shadow-xl transition-all flex justify-center items-center gap-3 group"
          >
            전략 수립 단계로 이동
            <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform"/>
          </button>
        </div>
      </div>

      {/* Manual Add Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="glass-panel w-full max-w-xl p-8 rounded-3xl shadow-2xl animate-scale-in">
            <h3 className="text-2xl font-bold text-slate-800 mb-6">텍스트 자료 추가</h3>
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">제목</label>
                <input
                  type="text"
                  value={newResTitle}
                  onChange={(e) => setNewResTitle(e.target.value)}
                  placeholder="예: 클라이언트 요구사항 v2"
                  className="glass-input w-full px-4 py-3 rounded-xl text-sm outline-none font-medium"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">내용</label>
                <textarea
                  value={newResContent}
                  onChange={(e) => setNewResContent(e.target.value)}
                  rows={8}
                  placeholder="여기에 텍스트 내용을 붙여넣으세요..."
                  className="glass-input w-full px-4 py-3 rounded-xl text-sm outline-none resize-none font-mono leading-relaxed"
                />
              </div>
              
              <SettingsControls />

              <div className="flex justify-end gap-3 pt-4">
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="px-6 py-2.5 text-slate-600 hover:bg-slate-100 rounded-xl font-medium transition-colors"
                >
                  취소
                </button>
                <button
                  onClick={handleManualAdd}
                  disabled={!newResTitle.trim()}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/30"
                >
                  저장
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* File Settings Modal */}
      {isSettingsModalOpen && pendingFile && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-3xl shadow-2xl animate-scale-in">
             <div className="flex items-center gap-4 mb-6">
               <div className="p-4 bg-blue-100 text-blue-600 rounded-2xl">
                 <FileType size={32} />
               </div>
               <div className="min-w-0">
                 <h3 className="text-xl font-bold text-slate-800">파일 분석</h3>
                 <p className="text-sm text-slate-500 truncate">{pendingFile.title}</p>
               </div>
             </div>
             
             <p className="text-sm text-slate-600 mb-6 leading-relaxed">
               처리하기 전에 AI 분석 파라미터를 설정하세요. 긴 파일은 토큰 제한에 따라 일부만 분석될 수 있습니다.
             </p>

             <SettingsControls />

             <div className="flex justify-end gap-3 mt-8">
                <button
                  onClick={() => {
                    setPendingFile(null);
                    setIsSettingsModalOpen(false);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="px-5 py-2.5 text-slate-600 hover:bg-slate-100 rounded-xl font-medium"
                >
                  취소
                </button>
                <button
                  onClick={confirmFileAdd}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-lg shadow-blue-500/30 flex items-center gap-2"
                >
                  <Lightbulb size={18} />
                  분석 및 추가
                </button>
             </div>
          </div>
        </div>
      )}

      {/* Insight Modal */}
      {viewingInsightResource && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
           <div className="glass-panel w-full max-w-3xl p-0 rounded-3xl shadow-2xl animate-scale-in flex flex-col max-h-[85vh] overflow-hidden">
              <div className="p-6 border-b border-slate-200/50 flex justify-between items-center bg-white/50">
                 <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg">
                        <Lightbulb size={24} />
                    </div>
                    <h3 className="text-xl font-bold text-slate-800">AI 분석 결과</h3>
                 </div>
                 <button onClick={() => setViewingInsightResourceId(null)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors">
                    <X size={24} />
                 </button>
              </div>
              
              <div className="p-8 overflow-y-auto bg-white/30">
                 <div className="mb-6 p-4 bg-indigo-50/80 border border-indigo-100 rounded-xl text-sm text-indigo-900 font-medium flex items-center gap-2">
                    <FileText size={16}/>
                    분석 중인 파일: <span className="font-bold underline">{viewingInsightResource.title}</span>
                 </div>
                 
                 {viewingInsightResource.isAnalyzing ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                        <div className="relative mb-4">
                            <div className="absolute inset-0 bg-indigo-500 rounded-full blur-xl opacity-20 animate-pulse"></div>
                            <Loader2 className="animate-spin text-indigo-600 relative z-10" size={48} />
                        </div>
                        <h4 className="text-lg font-bold text-slate-800">UX 컨텍스트 분석 중...</h4>
                        <p className="text-sm text-slate-500 mt-2 max-w-xs mx-auto">요구사항, 페인포인트 및 전략적 인사이트를 추출하고 있습니다.</p>
                    </div>
                 ) : (
                    <div className="prose prose-slate max-w-none prose-headings:font-bold prose-headings:text-slate-900 prose-p:text-slate-700 prose-li:text-slate-700">
                      {viewingInsightResource.insight ? (
                          <div className="whitespace-pre-wrap leading-relaxed">{viewingInsightResource.insight}</div>
                      ) : ( 
                          <div className="text-slate-400 italic">분석 결과가 없습니다.</div>
                      )}
                    </div>
                 )}
              </div>
              
              <div className="p-6 border-t border-slate-200/50 bg-white/50 flex justify-end">
                 <button 
                   onClick={() => setViewingInsightResourceId(null)}
                   className="px-6 py-2.5 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 transition-colors shadow-lg"
                 >
                   닫기
                 </button>
              </div>
           </div>
        </div>
      )}

    </div>
  );
};
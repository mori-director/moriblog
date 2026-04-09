import React, { useState, useEffect } from 'react';
import { AppState, Strategy, StrategyConfig, Requirement, StrategyOption, StrategySelection } from '../types';
import { generateStrategy, recommendConfig, generateRequirements, generateStrategyOptions } from '../services/geminiService';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Loader2, ChevronRight, History, Sparkles, Layout, Target, Palette, Cpu, ChevronDown, ChevronUp, Wand2, ListChecks, Split, FileText, CheckSquare, Square, ArrowRight, RefreshCw, MessageSquarePlus, BookOpen, Search, Compass, Layers, Users, Code, MessageCircle, CopyPlus, Edit3, Save, RotateCcw, Play, Link, AlertTriangle, Plus, X, Check, AlignLeft, Info, Globe, Settings, MousePointerClick } from 'lucide-react';

interface Props {
  appState: AppState;
  setAppState: React.Dispatch<React.SetStateAction<AppState>>;
  onNext: () => void;
  onBack: () => void;
}

// Option Constants
const INDUSTRIES = ['Finance', 'Commerce', 'Public', 'Manufacturing', 'Education', 'Startup', 'Medical', 'Travel'];
const TYPES = ['New Build (신규)', 'Renewal (리뉴얼)', 'Maintenance (유지보수)', 'Promotion (프로모션)'];
const KPIS = ['Branding', 'Lead Gen (DB)', 'Sales (매출)', 'Info Delivery', 'UX Improvement', 'Retention'];
const MOODS = ['Trustworthy', 'Trendy', 'Minimal', 'Vibrant', 'Corporate', 'Warm', 'Luxury', 'Tech'];

// --- Helper Functions ---
const slugify = (text: string) => text.toString().toLowerCase().replace(/\s+/g, '-').replace(/[^\w\uAC00-\uD7A3-]/g, '');

const extractTextFromChildren = (children: any): string => {
  return React.Children.toArray(children).map(child => {
    if (typeof child === 'string') return child;
    if (React.isValidElement(child)) return extractTextFromChildren((child as React.ReactElement<any>).props.children);
    return '';
  }).join('');
};

const extractHeaders = (markdown: string) => {
  if (!markdown) return [];
  const lines = markdown.split('\n');
  const headers = [];
  for (const line of lines) {
    const match = line.match(/^(#{1,3})\s+(.+)$/);
    if (match) headers.push({ level: match[1].length, text: match[2].replace(/\*\*/g, ''), id: slugify(match[2].replace(/\*\*/g, '')) });
  }
  return headers;
};

// --- Match Rate UI Helper ---
const MatchRateBadge = ({ score }: { score?: number }) => {
  if (score === undefined) return null;
  let color = 'bg-slate-100 text-slate-500';
  let label = 'Unknown';
  if (score >= 90) { color = 'bg-green-100 text-green-700 border-green-200'; label = `${score}% Explicit`; }
  else if (score >= 70) { color = 'bg-blue-50 text-blue-700 border-blue-200'; label = `${score}% High`; }
  else if (score >= 50) { color = 'bg-yellow-50 text-yellow-700 border-yellow-200'; label = `${score}% Implied`; }
  else { color = 'bg-orange-50 text-orange-700 border-orange-200'; label = `${score}% Inferred`; }
  return <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${color}`}>{label}</span>;
};

export const StepStrategy: React.FC<Props> = ({ appState, setAppState, onNext, onBack }) => {
  const [internalStep, setInternalStep] = useState<'config' | 'requirements' | 'options' | 'report'>('config');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('');
  const [isMagicFilling, setIsMagicFilling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [config, setConfig] = useState<StrategyConfig>({
    projectName: '', industry: 'Commerce', projectType: 'Renewal (리뉴얼)', devices: ['PC Web', 'Mobile Web'],
    kpis: ['Sales (매출)', 'UX Improvement'], problems: '', persona: '', competitors: '', moods: ['Trustworthy', 'Trendy'],
    primaryColor: '#4F46E5', references: '', referenceUrls: '', publishingReferences: '', techStack: 'React/Next.js',
    budget: '1억~3억원', timeline: '2~3개월'
  });

  const [generatedRequirements, setGeneratedRequirements] = useState<Requirement[]>([]);
  const [generatedOptions, setGeneratedOptions] = useState<StrategyOption[]>([]);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  
  const [strategyRefinement, setStrategyRefinement] = useState('');
  const [isEditingReport, setIsEditingReport] = useState(false);
  const [localReportContent, setLocalReportContent] = useState('');
  
  // Custom Input State for Chips
  const [customInputState, setCustomInputState] = useState<{ field: 'kpis' | 'moods' | null, value: string }>({ field: null, value: '' });

  const selectedResources = appState.resources.filter(r => r.isSelected);
  const currentStrategy = appState.strategies.find(s => s.id === appState.selectedStrategyId);

  useEffect(() => {
    if (currentStrategy?.content) setLocalReportContent(currentStrategy.content);
  }, [currentStrategy?.id, currentStrategy?.content]);

  // --- Handlers ---
  const handleMagicFill = async () => {
    const context = selectedResources.map(r => `Source: ${r.title}\n${r.content}`).join('\n\n');
    const hasContext = context.trim().length > 0;
    if (!config.projectName && !hasContext) { alert("프로젝트 명을 입력하거나 분석할 자료를 업로드해주세요."); return; }
    setIsMagicFilling(true);
    try {
      const recommended = await recommendConfig(config.projectName, config.industry, hasContext ? context : undefined);
      setConfig(prev => ({ 
        ...prev, 
        ...recommended, 
        projectName: (!prev.projectName && recommended.projectName) ? recommended.projectName : (prev.projectName || recommended.projectName || ''),
        kpis: Array.isArray(recommended.kpis) ? recommended.kpis : prev.kpis,
        moods: Array.isArray(recommended.moods) ? recommended.moods : prev.moods,
      }));
    } catch (e) { console.error(e); alert("자동 채우기 실패"); } finally { setIsMagicFilling(false); }
  };

  const handleAnalyzeRequirements = async () => {
    setIsLoading(true); setLoadingText("요구사항 분석 중..."); setError(null);
    try {
      const context = selectedResources.map(r => `Source: ${r.title}\n${r.content}`).join('\n\n');
      const reqs = await generateRequirements(context, config);
      setGeneratedRequirements(reqs); setInternalStep('requirements');
    } catch (e: any) { setError(e.message || "분석 실패"); } finally { setIsLoading(false); }
  };

  const handleGenerateOptions = async () => {
    const selectedReqs = generatedRequirements.filter(r => r.isSelected);
    if (selectedReqs.length === 0) { alert("최소 1개 이상의 요구사항을 선택해주세요."); return; }
    setIsLoading(true); setLoadingText("전략 옵션 도출 중..."); setError(null);
    try {
       const options = await generateStrategyOptions(config, selectedReqs);
       setGeneratedOptions(options); setInternalStep('options');
       if(options.length > 0) setSelectedOptionId(options[0].id);
       setStrategyRefinement(''); 
    } catch (e: any) { setError(e.message || "전략 생성 실패"); } finally { setIsLoading(false); }
  };

  const handleRegenerateOptions = async () => {
     const selectedReqs = generatedRequirements.filter(r => r.isSelected);
     if (selectedReqs.length === 0) return;
     setIsLoading(true); setLoadingText("옵션 재생성 중..."); setError(null);
     try {
       const options = await generateStrategyOptions(config, selectedReqs, strategyRefinement);
       setGeneratedOptions(options); setStrategyRefinement('');
       if(options.length > 0) setSelectedOptionId(options[0].id); else setSelectedOptionId(null);
     } catch (e: any) { setError(e.message || "재생성 실패"); } finally { setIsLoading(false); }
  };

  const handleGenerateReport = async () => {
    if (!selectedOptionId) { alert("전략 옵션을 선택해주세요."); return; }
    const selectedOpt = generatedOptions.find(o => o.id === selectedOptionId);
    if (!selectedOpt) return;
    setIsLoading(true); setLoadingText("최종 리포트 작성 중..."); setError(null);
    try {
      const context = selectedResources.map(r => `Source: ${r.title}\n${r.content}`).join('\n\n');
      const markdown = await generateStrategy(context, config, { ...selectedOpt, summary: `Selected: ${selectedOpt.title}` }, generatedRequirements.filter(r => r.isSelected), strategyRefinement, appState.creativity);
      
      const newStrategy: Strategy = {
        id: Date.now().toString(), config: { ...config }, generatedRequirements, generatedOptions,
        selectionState: { projectInfoId: selectedOptionId, analysisId: selectedOptionId, interviewsId: selectedOptionId, implementationId: selectedOptionId },
        content: markdown, createdAt: Date.now(),
      };
      setAppState(prev => ({ ...prev, strategies: [newStrategy, ...prev.strategies], selectedStrategyId: newStrategy.id }));
      setInternalStep('report'); setStrategyRefinement('');
    } catch (e: any) { setError(e.message || "리포트 생성 실패"); } finally { setIsLoading(false); }
  };

  const handleRefineReport = async () => {
    if (!currentStrategy) return;
    setIsLoading(true); setLoadingText("리포트 수정 중..."); setError(null);
    try {
      const context = selectedResources.map(r => `Source: ${r.title}\n${r.content}`).join('\n\n');
      const newMarkdown = await generateStrategy(context, currentStrategy.config, {}, currentStrategy.generatedRequirements?.filter(r => r.isSelected) || [], strategyRefinement, appState.creativity, localReportContent);
      const updatedStrategy = { ...currentStrategy, content: newMarkdown, createdAt: Date.now() };
      setAppState(prev => ({ ...prev, strategies: prev.strategies.map(s => s.id === updatedStrategy.id ? updatedStrategy : s) }));
      setLocalReportContent(newMarkdown); setStrategyRefinement('');
    } catch (e: any) { setError(e.message || "수정 실패"); } finally { setIsLoading(false); }
  };

  const handleManualSave = () => {
    if (!currentStrategy) return;
    const updatedStrategy = { ...currentStrategy, content: localReportContent };
    setAppState(prev => ({ ...prev, strategies: prev.strategies.map(s => s.id === updatedStrategy.id ? updatedStrategy : s) }));
  };

  const handleProceedToNextStep = () => {
    if (localReportContent && currentStrategy && localReportContent !== currentStrategy.content) {
      handleManualSave();
    }
    onNext();
  };

  const toggleSelection = (key: keyof StrategyConfig, value: string) => {
    const current = config[key] as string[];
    setConfig({ ...config, [key]: current.includes(value) ? current.filter(item => item !== value) : [...current, value] });
  };

  const handleAddCustomItem = (key: 'kpis' | 'moods', value: string) => {
    if (!value.trim()) return;
    const current = config[key] as string[];
    if (!current.includes(value)) {
       setConfig({ ...config, [key]: [...current, value] });
    }
    setCustomInputState({ field: null, value: '' });
  };

  // --- UI Components ---
  const reportHeaders = internalStep === 'report' ? extractHeaders(localReportContent) : [];

  return (
    <div className="h-full flex flex-col gap-6 animate-fade-in">
       {/* Error Banner */}
       {error && (
            <div className="glass-panel p-4 border-l-4 border-red-500 flex items-center justify-between animate-fade-in shrink-0">
               <div className="flex items-center gap-3">
                  <AlertTriangle className="text-red-500" />
                  <p className="text-red-700 font-medium">{error}</p>
               </div>
               <button onClick={() => setError(null)}><X size={18} className="text-red-400"/></button>
            </div>
       )}

       {/* Main Workflow Layout */}
       <div className="flex-1 flex gap-6 min-h-0">
          
          {/* Left Panel: Workflow Steps & Forms */}
          <div className="w-[500px] flex flex-col glass-panel rounded-2xl overflow-hidden shrink-0 shadow-xl">
             {/* Workflow Stepper Header */}
             <div className="p-5 border-b border-white/40 bg-white/40 backdrop-blur-md shrink-0">
                <div className="flex items-center gap-2 mb-4">
                  <div className="p-2 bg-indigo-100 text-indigo-700 rounded-lg">
                    <Wand2 size={20} />
                  </div>
                  <h2 className="font-bold text-slate-800 text-lg">전략 수립 워크플로우</h2>
                </div>
                <div className="flex items-center justify-between relative px-2">
                   {['config', 'requirements', 'options', 'report'].map((step, idx) => {
                     const isActive = internalStep === step;
                     const isPast = ['config', 'requirements', 'options', 'report'].indexOf(internalStep) > idx;
                     // Label mapping
                     const stepLabels: {[key: string]: string} = {
                        config: '설정',
                        requirements: '요구사항',
                        options: '옵션',
                        report: '리포트'
                     };
                     
                     return (
                       <button 
                         key={step} 
                         onClick={() => setInternalStep(step as any)}
                         disabled={!isPast && !isActive}
                         className={`relative z-10 flex flex-col items-center gap-1 ${isActive ? 'text-indigo-700' : isPast ? 'text-slate-600' : 'text-slate-300'}`}
                       >
                         <div className={`w-3 h-3 rounded-full border-2 transition-all ${isActive ? 'bg-indigo-600 border-indigo-600 scale-125' : isPast ? 'bg-indigo-400 border-indigo-400' : 'bg-white border-slate-300'}`}></div>
                         <span className="text-[10px] font-bold uppercase tracking-wider">{stepLabels[step]}</span>
                       </button>
                     )
                   })}
                   <div className="absolute top-1.5 left-0 right-0 h-0.5 bg-slate-200 -z-0 mx-4">
                     <div className="h-full bg-indigo-400 transition-all duration-500" style={{ width: `${(['config', 'requirements', 'options', 'report'].indexOf(internalStep) / 3) * 100}%` }}></div>
                   </div>
                </div>
             </div>

             {/* Content Area */}
             <div className="flex-1 overflow-y-auto p-6 bg-white/30 space-y-6 flex flex-col">
                
                {/* 1. CONFIGURATION */}
                {internalStep === 'config' && (
                  <div className="space-y-8 animate-fade-in">
                     <div className="relative">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 block ml-1">프로젝트 명 (Project Name)</label>
                        <div className="flex gap-2">
                          <input 
                            type="text" 
                            value={config.projectName}
                            onChange={(e) => setConfig({...config, projectName: e.target.value})}
                            placeholder="프로젝트 명을 입력하세요..."
                            className="glass-input flex-1 px-4 py-3 rounded-2xl font-bold text-slate-900 outline-none shadow-sm"
                          />
                          <button 
                            onClick={handleMagicFill}
                            disabled={isMagicFilling}
                            className="w-14 h-14 bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-2xl shadow-lg shadow-indigo-500/30 hover:shadow-indigo-500/50 transition-all active:scale-95 flex items-center justify-center shrink-0"
                          >
                             {isMagicFilling ? <Loader2 className="animate-spin" size={20} /> : <Sparkles size={20} />}
                          </button>
                        </div>
                     </div>

                     <div className="space-y-4">
                        <h3 className="font-bold text-slate-800 flex items-center gap-2 border-b border-slate-200/60 pb-2">
                           <Layout size={18} className="text-indigo-600"/> 기본 정보 (Basics)
                        </h3>
                        <div>
                          <label className="text-sm font-bold text-slate-700 mb-2 block ml-1">산업군</label>
                          <select className="glass-input w-full px-4 py-3 rounded-2xl text-sm font-medium" value={INDUSTRIES.includes(config.industry) ? config.industry : '__custom__'} onChange={(e) => setConfig({...config, industry: e.target.value === '__custom__' ? '' : e.target.value})}>
                            {INDUSTRIES.map(i => <option key={i} value={i}>{i}</option>)}
                            <option value="__custom__">직접 입력</option>
                          </select>
                          {!INDUSTRIES.includes(config.industry) && <input type="text" className="glass-input w-full mt-3 px-4 py-3 rounded-2xl text-sm" value={config.industry} onChange={e => setConfig({...config, industry: e.target.value})} placeholder="산업군 입력..." autoFocus />}
                        </div>
                        <div>
                          <label className="text-sm font-bold text-slate-700 mb-2 block ml-1">프로젝트 유형</label>
                          <select className="glass-input w-full px-4 py-3 rounded-2xl text-sm font-medium" value={TYPES.includes(config.projectType) ? config.projectType : '__custom__'} onChange={(e) => setConfig({...config, projectType: e.target.value === '__custom__' ? '' : e.target.value})}>
                            {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                            <option value="__custom__">직접 입력</option>
                          </select>
                          {!TYPES.includes(config.projectType) && <input type="text" className="glass-input w-full mt-3 px-4 py-3 rounded-2xl text-sm" value={config.projectType} onChange={e => setConfig({...config, projectType: e.target.value})} placeholder="유형 입력..." autoFocus />}
                        </div>
                     </div>

                     <div className="space-y-4">
                        <h3 className="font-bold text-slate-800 flex items-center gap-2 border-b border-slate-200/60 pb-2">
                           <Target size={18} className="text-indigo-600"/> 전략 및 디자인 (Strategy & Design)
                        </h3>
                        
                        {/* KPIs with Custom Input */}
                        <div>
                           <label className="text-sm font-bold text-slate-700 mb-3 block ml-1">핵심 지표 (KPIs)</label>
                           <div className="flex flex-wrap gap-2">
                             {KPIS.map(k => (
                               <button key={k} onClick={() => toggleSelection('kpis', k)} className={`text-xs font-bold px-4 py-2 rounded-full border transition-all ${config.kpis.includes(k) ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-500/30' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}>{k}</button>
                             ))}
                             {config.kpis.filter(k => !KPIS.includes(k)).map(k => (
                                <button key={k} onClick={() => toggleSelection('kpis', k)} className="text-xs font-bold px-4 py-2 rounded-full border bg-indigo-600 border-indigo-600 text-white flex items-center gap-1 shadow-md shadow-indigo-500/30">
                                  {k} <X size={12} className="opacity-70"/>
                                </button>
                             ))}
                             
                             {customInputState.field === 'kpis' ? (
                               <div className="flex items-center gap-1 animate-scale-in">
                                 <input 
                                   type="text" 
                                   value={customInputState.value} 
                                   onChange={(e) => setCustomInputState({ ...customInputState, value: e.target.value })}
                                   onKeyDown={(e) => e.key === 'Enter' && handleAddCustomItem('kpis', customInputState.value)}
                                   placeholder="KPI 직접 입력..."
                                   className="text-xs px-2 py-1.5 border border-slate-300 rounded-lg w-28 focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
                                   autoFocus
                                 />
                                 <button onClick={() => handleAddCustomItem('kpis', customInputState.value)} className="text-green-600 hover:bg-green-100 rounded p-1"><Check size={14}/></button>
                                 <button onClick={() => setCustomInputState({ field: null, value: '' })} className="text-slate-400 hover:bg-slate-100 rounded p-1"><X size={14}/></button>
                               </div>
                             ) : (
                               <button onClick={() => setCustomInputState({ field: 'kpis', value: '' })} className="text-xs px-2 py-1.5 rounded-full border border-dashed border-slate-300 text-slate-500 hover:bg-slate-50 flex items-center gap-1">
                                 <Plus size={12} /> 추가
                               </button>
                             )}
                           </div>
                        </div>

                        <div>
                          <label className="text-sm font-semibold text-slate-700 mb-1 block">문제점 및 현황</label>
                          <textarea className="glass-input w-full px-4 py-2 rounded-xl text-sm resize-none" rows={2} value={config.problems} onChange={e => setConfig({...config, problems: e.target.value})} placeholder="현재 겪고 있는 문제점이나 페인포인트를 기술하세요..." />
                        </div>
                        
                        <div>
                          <label className="text-sm font-semibold text-slate-700 mb-1 block">경쟁사</label>
                          <textarea className="glass-input w-full px-4 py-2 rounded-xl text-sm resize-none" rows={1} value={config.competitors} onChange={e => setConfig({...config, competitors: e.target.value})} placeholder="분석할 경쟁사명을 입력하세요..." />
                        </div>

                        {/* Moods with Custom Input */}
                        <div>
                           <label className="text-sm font-semibold text-slate-700 mb-2 block">디자인 톤앤매너</label>
                           <div className="flex flex-wrap gap-2">
                             {MOODS.map(m => (
                               <button key={m} onClick={() => toggleSelection('moods', m)} className={`text-xs font-bold px-3 py-1.5 rounded-full border transition-all ${config.moods.includes(m) ? 'bg-indigo-500 border-indigo-500 text-white shadow-md shadow-indigo-500/30' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}>{m}</button>
                             ))}
                             {config.moods.filter(m => !MOODS.includes(m)).map(m => (
                                <button key={m} onClick={() => toggleSelection('moods', m)} className="text-xs font-bold px-3 py-1.5 rounded-full border bg-indigo-500 border-indigo-500 text-white flex items-center gap-1 shadow-md shadow-indigo-500/30">
                                  {m} <X size={12} className="opacity-70"/>
                                </button>
                             ))}

                             {customInputState.field === 'moods' ? (
                               <div className="flex items-center gap-1 animate-scale-in">
                                 <input 
                                   type="text" 
                                   value={customInputState.value} 
                                   onChange={(e) => setCustomInputState({ ...customInputState, value: e.target.value })}
                                   onKeyDown={(e) => e.key === 'Enter' && handleAddCustomItem('moods', customInputState.value)}
                                   placeholder="Mood 직접 입력..."
                                   className="text-xs px-2 py-1.5 border border-slate-300 rounded-lg w-28 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                                   autoFocus
                                 />
                                 <button onClick={() => handleAddCustomItem('moods', customInputState.value)} className="text-green-600 hover:bg-green-100 rounded p-1"><Check size={14}/></button>
                                 <button onClick={() => setCustomInputState({ field: null, value: '' })} className="text-slate-400 hover:bg-slate-100 rounded p-1"><X size={14}/></button>
                               </div>
                             ) : (
                               <button onClick={() => setCustomInputState({ field: 'moods', value: '' })} className="text-xs px-2 py-1.5 rounded-full border border-dashed border-slate-300 text-slate-500 hover:bg-slate-50 flex items-center gap-1">
                                 <Plus size={12} /> 추가
                               </button>
                             )}
                           </div>
                        </div>

                        {/* Reference Fields */}
                        <div className="pt-2 border-t border-slate-200/50">
                           <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">디자인 레퍼런스</label>
                           <textarea className="glass-input w-full px-4 py-2 rounded-xl text-sm resize-none mb-3" rows={2} value={config.references} onChange={e => setConfig({...config, references: e.target.value})} placeholder="예: 모던하고 심플한 스타일, 토스 같은 UI..." />
                           
                           <label className="text-xs font-bold text-slate-500 uppercase mb-2 block flex items-center gap-1"><Globe size={12}/> 참고 URL</label>
                           <textarea className="glass-input w-full px-4 py-2 rounded-xl text-sm resize-none mb-3 font-mono text-xs" rows={2} value={config.referenceUrls} onChange={e => setConfig({...config, referenceUrls: e.target.value})} placeholder="https://..." />

                           <label className="text-xs font-bold text-slate-500 uppercase mb-2 block flex items-center gap-1"><Code size={12}/> 퍼블리싱 / 기술 스택</label>
                           <textarea className="glass-input w-full px-4 py-2 rounded-xl text-sm resize-none" rows={2} value={config.publishingReferences} onChange={e => setConfig({...config, publishingReferences: e.target.value})} placeholder="예: 웹접근성 준수, 모바일 우선, React 기반..." />
                        </div>
                     </div>
                  </div>
                )}

                {/* 2. REQUIREMENTS */}
                {internalStep === 'requirements' && (
                   <div className="space-y-6 animate-fade-in">
                      {/* ... existing code ... */}
                      <div className="p-4 bg-amber-50/80 border border-amber-200 rounded-xl text-xs text-amber-800 flex gap-2">
                         <Info size={16} className="shrink-0"/>
                         <p>AI가 요구사항을 추출했습니다. 선택하지 않은 항목은 전략 수립에서 제외됩니다.</p>
                      </div>
                      {['Planning', 'Design', 'Publishing', 'Process'].map(cat => {
                        const reqs = generatedRequirements.filter(r => r.category === cat);
                        if(reqs.length === 0) return null;
                        
                        // Category Label Translation
                        const catLabels: {[key: string]: string} = {
                           Planning: '기획',
                           Design: '디자인',
                           Publishing: '퍼블리싱',
                           Process: '관리/기타'
                        };

                        return (
                          <div key={cat}>
                             <h4 className="text-xs font-bold text-slate-400 uppercase mb-2 ml-1 flex items-center gap-1"><Layers size={12}/> {catLabels[cat] || cat}</h4>
                             <div className="space-y-2">
                               {reqs.map(r => (
                                 <div key={r.id} onClick={() => { setGeneratedRequirements(prev => prev.map(pr => pr.id === r.id ? { ...pr, isSelected: !pr.isSelected } : pr)) }} 
                                    className={`p-3 rounded-xl border cursor-pointer transition-all flex gap-3 ${r.isSelected ? 'bg-white border-indigo-200 shadow-sm' : 'bg-white/40 border-transparent opacity-60'}`}>
                                    <div className={`mt-0.5 ${r.isSelected ? 'text-indigo-600' : 'text-slate-300'}`}>
                                      {r.isSelected ? <CheckSquare size={16}/> : <Square size={16}/>}
                                    </div>
                                    <div className="flex-1">
                                       <div className="flex items-center gap-2 mb-1">
                                          <span className="text-[10px] font-mono bg-slate-100 text-slate-500 px-1.5 rounded">{r.code}</span>
                                          <MatchRateBadge score={r.matchRate} />
                                          {r.source && <span className="text-[10px] text-slate-400 flex items-center gap-1 truncate max-w-[120px]"><FileText size={10}/> {r.source}</span>}
                                       </div>
                                       <p className="text-sm text-slate-800 leading-snug">{r.description}</p>
                                    </div>
                                 </div>
                               ))}
                             </div>
                          </div>
                        )
                      })}
                   </div>
                )}

                {/* 3. OPTIONS */}
                {internalStep === 'options' && (
                   <div className="space-y-6 animate-fade-in">
                      {generatedOptions.map(opt => {
                        const isSelected = selectedOptionId === opt.id;
                        return (
                          <div key={opt.id} onClick={() => setSelectedOptionId(opt.id)} 
                            className={`relative overflow-hidden rounded-2xl border-2 cursor-pointer transition-all duration-300 ${isSelected ? 'bg-white border-indigo-600 shadow-xl shadow-indigo-200/50' : 'bg-white/60 border-transparent hover:bg-white hover:border-indigo-200'}`}>
                             {isSelected && <div className="absolute top-0 left-0 w-full h-1 bg-indigo-600"></div>}
                             <div className="p-5">
                                <div className="flex justify-between items-start mb-2">
                                  <h3 className="font-bold text-lg text-slate-800">{opt.title}</h3>
                                  {isSelected ? <div className="bg-indigo-600 text-white p-1 rounded-full"><Check size={14}/></div> : <div className="w-6 h-6 rounded-full border-2 border-slate-200"></div>}
                                </div>
                                <p className="text-sm text-slate-500 mb-4 line-clamp-2">{opt.summary}</p>
                                
                                {/* Expanded Details for Selected */}
                                {isSelected && (
                                  <div className="mt-5 pt-5 border-t border-slate-200/60 space-y-6 animate-scale-in origin-top cursor-default" onClick={(e) => e.stopPropagation()}>
                                     
                                     {/* 1. Project Overview */}
                                     <div className="space-y-3">
                                        <h4 className="text-sm font-bold text-indigo-900 flex items-center gap-2">
                                           <div className="p-1 bg-indigo-100 rounded text-indigo-600"><Target size={14}/></div>
                                           프로젝트 목표 및 기대효과
                                        </h4>
                                        <div className="bg-indigo-50/30 p-4 rounded-xl border border-indigo-100/50">
                                            <p className="text-sm text-slate-700 font-medium mb-3 leading-relaxed">{opt.projectInfo.overview}</p>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div>
                                                   <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1 block">핵심 목표</span>
                                                   <ul className="space-y-1">
                                                      {opt.projectInfo.goals.map((g, i) => (
                                                         <li key={i} className="text-xs text-slate-600 flex items-start gap-1.5">
                                                            <span className="w-1 h-1 rounded-full bg-indigo-400 mt-1.5 shrink-0"></span>{g}
                                                         </li>
                                                      ))}
                                                   </ul>
                                                </div>
                                                <div>
                                                   <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1 block">기대 효과</span>
                                                   <ul className="space-y-1">
                                                      {opt.projectInfo.expected_effects.map((e, i) => (
                                                         <li key={i} className="text-xs text-slate-600 flex items-start gap-1.5">
                                                            <span className="w-1 h-1 rounded-full bg-indigo-400 mt-1.5 shrink-0"></span>{e}
                                                         </li>
                                                      ))}
                                                   </ul>
                                                </div>
                                            </div>
                                        </div>
                                     </div>

                                     {/* 2. Analysis & Insights */}
                                     <div className="space-y-3">
                                        <h4 className="text-sm font-bold text-blue-900 flex items-center gap-2">
                                           <div className="p-1 bg-blue-100 rounded text-blue-600"><Search size={14}/></div>
                                           분석 및 인사이트
                                        </h4>
                                        <div className="grid grid-cols-1 gap-3">
                                            <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
                                                <span className="text-xs font-bold text-slate-500 block mb-2">UX 인사이트</span>
                                                <ul className="space-y-1">
                                                   {opt.analysis.ux_insights.map((insight, i) => (
                                                      <li key={i} className="text-xs text-slate-700 flex items-start gap-2">
                                                         <Check size={12} className="text-blue-500 mt-0.5 shrink-0"/>
                                                         {insight}
                                                      </li>
                                                   ))}
                                                </ul>
                                            </div>
                                            <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
                                                 <span className="text-xs font-bold text-slate-500 block mb-2">주요 경쟁사 분석</span>
                                                 <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-thin">
                                                    {opt.analysis.competitors.map((comp, i) => (
                                                       <div key={i} className="min-w-[140px] p-2 bg-slate-50 rounded-lg border border-slate-100">
                                                          <div className="font-bold text-xs text-slate-800">{comp.name}</div>
                                                          <div className="text-[10px] text-slate-500 mt-1 line-clamp-2">{comp.strategy_implication}</div>
                                                       </div>
                                                    ))}
                                                 </div>
                                            </div>
                                        </div>
                                     </div>

                                     {/* 3. Implementation Strategy */}
                                     <div className="space-y-3">
                                        <h4 className="text-sm font-bold text-purple-900 flex items-center gap-2">
                                           <div className="p-1 bg-purple-100 rounded text-purple-600"><Cpu size={14}/></div>
                                           구현 및 수행 전략
                                        </h4>
                                        
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                           <div className="bg-purple-50/30 p-3 rounded-xl border border-purple-100/50">
                                              <span className="text-xs font-bold text-purple-600 block mb-1">디자인 전략 ({opt.implementation.design_strategy.trend})</span>
                                              <p className="text-xs text-slate-700 leading-relaxed mb-2">{opt.implementation.design_strategy.concept}</p>
                                              <p className="text-[10px] text-slate-500">{opt.implementation.design_strategy.strategy}</p>
                                           </div>
                                           <div className="bg-purple-50/30 p-3 rounded-xl border border-purple-100/50">
                                              <span className="text-xs font-bold text-purple-600 block mb-1">UI/UX 전략</span>
                                              <p className="text-xs text-slate-700 leading-relaxed">{opt.implementation.ui_ux_strategy}</p>
                                           </div>
                                        </div>

                                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                                           <span className="text-xs font-bold text-slate-500 block mb-2">상세 수행 방안 (Detailed Plan)</span>
                                           <div className="grid grid-cols-1 gap-2">
                                              {opt.implementation.detailed_service_plan.map((plan, i) => (
                                                 <div key={i} className="flex items-start gap-2 text-xs text-slate-700">
                                                    <div className="w-4 h-4 rounded-full bg-slate-100 flex items-center justify-center text-[9px] font-bold text-slate-500 shrink-0">{i+1}</div>
                                                    {plan}
                                                 </div>
                                              ))}
                                           </div>
                                        </div>
                                     </div>

                                     {/* 4. Target Personas */}
                                     <div className="space-y-3">
                                        <h4 className="text-sm font-bold text-orange-900 flex items-center gap-2">
                                           <div className="p-1 bg-orange-100 rounded text-orange-600"><Users size={14}/></div>
                                           타겟 페르소나
                                        </h4>
                                        <div className="grid grid-cols-2 gap-3">
                                            {opt.interviews.personas.map((p, i) => (
                                               <div key={i} className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
                                                  <div className="flex items-center justify-between mb-1">
                                                      <span className="font-bold text-xs text-slate-800">{p.name}</span>
                                                      <span className="text-[10px] bg-orange-50 text-orange-600 px-1.5 py-0.5 rounded-full">{p.validation_focus.split(' ')[0]}</span>
                                                  </div>
                                                  <p className="text-[10px] text-slate-500 leading-snug">{p.definition}</p>
                                                  <p className="text-[10px] text-slate-400 mt-1 italic">"{p.purpose}"</p>
                                               </div>
                                            ))}
                                        </div>
                                     </div>

                                  </div>
                                )}
                             </div>
                          </div>
                        )
                      })}

                      <div className="p-4 bg-white/50 rounded-2xl border border-white/60 backdrop-blur-sm mt-4">
                         <label className="text-xs font-bold text-slate-500 uppercase mb-2 flex items-center gap-1"><Edit3 size={12}/> 전략 옵션 수정/보강</label>
                         <p className="text-[10px] text-slate-400 mb-2">AI에게 옵션 수정을 지시하세요 (예: "모바일 앱 기능을 더 강조해줘")</p>
                         <div className="flex gap-2">
                           <input 
                             value={strategyRefinement} 
                             onChange={(e) => setStrategyRefinement(e.target.value)} 
                             placeholder="수정 지시사항 입력..." 
                             className="glass-input flex-1 px-3 py-2 rounded-xl text-sm"
                           />
                           <button onClick={handleRegenerateOptions} disabled={isLoading} className="bg-indigo-100 text-indigo-700 px-3 py-2 rounded-xl hover:bg-indigo-200 transition-colors flex items-center gap-2 font-bold text-xs">
                             <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
                             재생성
                           </button>
                         </div>
                      </div>
                   </div>
                )}

                {/* 4. REPORT TOC & EDITOR (Left Panel - Merged View) */}
                {internalStep === 'report' && (
                  <div className="flex flex-col h-full animate-fade-in gap-4">
                     {/* TOC Section - Expanded to fill since editor is gone */}
                     <div className="flex-1 overflow-y-auto pr-1">
                        <div className="flex items-center justify-between mb-2 sticky top-0 bg-white/95 backdrop-blur-sm py-1 z-10 border-b border-slate-100">
                           <h3 className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1 ml-1"><ListChecks size={12}/> 목차 (Navigation)</h3>
                           <span className="text-[10px] text-slate-400">클릭하여 미리보기 이동</span>
                        </div>
                        <div className="space-y-0.5">
                           {reportHeaders.map((header, idx) => (
                             <button key={idx} onClick={() => document.getElementById(header.id)?.scrollIntoView({ behavior: 'smooth' })} 
                               className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-all hover:bg-white hover:text-indigo-600 hover:shadow-sm truncate ${header.level === 1 ? 'font-bold text-slate-800' : 'text-slate-500 pl-6'}`}>
                               {header.text}
                             </button>
                           ))}
                        </div>
                     </div>
                  </div>
                )}
             </div>

             {/* Action Bar */}
             <div className="p-5 border-t border-white/40 bg-white/40 backdrop-blur-md flex justify-between gap-3 shrink-0">
                 <button 
                   onClick={() => {
                     if (internalStep === 'config') onBack();
                     else setInternalStep(prev => prev === 'report' ? 'options' : prev === 'options' ? 'requirements' : 'config');
                   }}
                   className="px-4 py-2 text-slate-500 hover:text-slate-800 font-medium text-sm"
                 >
                   이전
                 </button>
                 <button 
                   onClick={() => {
                     if (internalStep === 'config') handleAnalyzeRequirements();
                     else if (internalStep === 'requirements') handleGenerateOptions();
                     else if (internalStep === 'options') handleGenerateReport();
                     else if (internalStep === 'report') handleProceedToNextStep();
                   }}
                   disabled={isLoading || (internalStep === 'config' && !config.projectName)}
                   className={`flex-1 py-3 rounded-xl font-bold text-white shadow-lg transition-all flex justify-center items-center gap-2 bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/30`}
                 >
                    {isLoading ? <Loader2 className="animate-spin" size={18} /> : internalStep === 'options' ? <FileText size={18}/> : internalStep === 'report' ? <ArrowRight size={18}/> : <ArrowRight size={18}/>}
                    {isLoading ? "처리 중..." : internalStep === 'config' ? "요구사항 분석" : internalStep === 'requirements' ? "전략 옵션 생성" : internalStep === 'report' ? "제안서 작성 (Next)" : "리포트 작성"}
                 </button>
             </div>
          </div>

          {/* Right Panel: Content Viewer */}
          <div className="flex-1 flex flex-col gap-4 min-w-0">
             {/* History Chips */}
             <div className="h-14 glass-panel rounded-2xl flex items-center px-4 overflow-x-auto gap-2 shrink-0">
                <History size={16} className="text-slate-400 mr-2 shrink-0" />
                {appState.strategies.map(s => (
                   <button key={s.id} onClick={() => { setAppState(prev => ({ ...prev, selectedStrategyId: s.id })); setInternalStep('report'); }}
                     className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all whitespace-nowrap ${s.id === appState.selectedStrategyId ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'}`}>
                     {s.config.projectName}
                   </button>
                ))}
             </div>

             {/* Main Markdown Viewer (Preview Only) */}
             <div className="flex-1 glass-panel rounded-3xl overflow-hidden flex flex-col relative shadow-2xl">
                <div className="p-4 border-b border-slate-200/50 bg-white/50 backdrop-blur-sm flex justify-between items-center shrink-0">
                   <h3 className="font-bold text-slate-800 flex items-center gap-2">
                      <FileText size={18} className="text-indigo-600"/> 
                      전략 리포트 {isEditingReport ? '(직접 수정)' : '미리보기'}
                   </h3>
                   {currentStrategy && (
                     <button 
                        onClick={() => {
                           if (isEditingReport) {
                              handleManualSave(); 
                              setIsEditingReport(false);
                           } else {
                              setIsEditingReport(true);
                           }
                        }}
                        className="text-xs font-bold text-slate-500 hover:text-indigo-600 flex items-center gap-1 px-3 py-1.5 bg-white rounded-lg shadow-sm transition-all border border-slate-200"
                     >
                       {isEditingReport ? <Check size={14}/> : <Edit3 size={14}/>} {isEditingReport ? "편집 완료" : "직접 편집"}
                     </button>
                   )}
                </div>
                
                <div className="flex-1 overflow-y-auto bg-white/60 relative scroll-smooth p-8" id="report-preview-container">
                   {isLoading && (
                     <div className="absolute inset-0 bg-white/80 z-20 flex flex-col items-center justify-center backdrop-blur-sm">
                        <Loader2 className="animate-spin text-indigo-600 mb-4" size={40} />
                        <p className="text-slate-600 font-bold text-lg">{loadingText}</p>
                     </div>
                   )}

                   {currentStrategy ? (
                      isEditingReport ? (
                        <textarea 
                           value={localReportContent} 
                           onChange={(e) => setLocalReportContent(e.target.value)} 
                           className="w-full h-full p-8 resize-none outline-none font-mono text-sm leading-relaxed bg-transparent"
                           placeholder="리포트 내용을 직접 수정하세요..."
                        />
                      ) : (
                        <div className="max-w-4xl mx-auto">
                           <ReactMarkdown 
                              remarkPlugins={[remarkGfm]}
                              components={{
                                 h1: ({node, ...props}) => <h1 className="text-2xl font-extrabold text-slate-900 mb-6 pb-2 border-b-2 border-slate-100" id={slugify(extractTextFromChildren(props.children))} {...props} />,
                                 h2: ({node, ...props}) => <h2 className="text-xl font-bold text-slate-800 mt-8 mb-4 flex items-center gap-2" id={slugify(extractTextFromChildren(props.children))} {...props} />,
                                 h3: ({node, ...props}) => <h3 className="text-lg font-bold text-indigo-700 mt-6 mb-3" id={slugify(extractTextFromChildren(props.children))} {...props} />,
                                 p: ({node, ...props}) => <p className="text-sm text-slate-700 leading-7 mb-4" {...props} />,
                                 ul: ({node, ...props}) => <ul className="list-disc list-outside ml-5 space-y-1 mb-4 text-slate-700 marker:text-indigo-500" {...props} />,
                                 ol: ({node, ...props}) => <ol className="list-decimal list-outside ml-5 space-y-1 mb-4 text-slate-700 marker:text-indigo-500 font-medium" {...props} />,
                                 li: ({node, ...props}) => <li className="pl-1" {...props} />,
                                 blockquote: ({node, ...props}) => <blockquote className="border-l-4 border-indigo-500 pl-4 py-1 my-4 bg-slate-50 text-slate-600 italic rounded-r" {...props} />,
                                 strong: ({node, ...props}) => <strong className="font-bold text-slate-900" {...props} />,
                                 table: ({node, ...props}) => <div className="overflow-x-auto my-6 rounded-lg border border-slate-200"><table className="min-w-full text-sm text-left" {...props} /></div>,
                                 thead: ({node, ...props}) => <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold" {...props} />,
                                 tbody: ({node, ...props}) => <tbody className="divide-y divide-slate-100" {...props} />,
                                 tr: ({node, ...props}) => <tr className="hover:bg-slate-50/50 transition-colors" {...props} />,
                                 th: ({node, ...props}) => <th className="px-4 py-3 font-bold" {...props} />,
                                 td: ({node, ...props}) => <td className="px-4 py-3 text-slate-600 align-top" {...props} />,
                              }}
                           >
                              {localReportContent}
                           </ReactMarkdown>
                        </div>
                      )
                   ) : (
                      <div className="h-full flex flex-col items-center justify-center text-slate-400">
                         <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-4"><Layers size={32} className="text-slate-300"/></div>
                         <p className="font-medium">워크플로우를 완료하여 리포트를 생성하세요.</p>
                      </div>
                   )}
                </div>
                
                {/* AI Refine Bar */}
                {currentStrategy && !isEditingReport && (
                  <div className="p-4 border-t border-slate-200/50 bg-white/80 backdrop-blur-md flex gap-2 shrink-0">
                     <input type="text" value={strategyRefinement} onChange={(e) => setStrategyRefinement(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && strategyRefinement && handleRefineReport()} 
                       placeholder="AI로 내용 다듬기 (예: '톤앤매너를 더 전문적으로 수정해줘')" className="glass-input flex-1 px-4 py-3 rounded-xl text-sm" />
                     <button onClick={handleRefineReport} disabled={!strategyRefinement || isLoading} className="bg-indigo-600 text-white px-5 rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-500/30 transition-all font-bold">수정 요청</button>
                  </div>
                )}
             </div>

             {/* Footer Actions (REMOVED as requested) */}
          </div>

       </div>
    </div>
  );
};
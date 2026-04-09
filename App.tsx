import React, { useState } from 'react';
import { Step, AppState, Resource, Strategy, ProposalVersion } from './types';
import { StepResources } from './components/StepResources';
import { StepStrategy } from './components/StepStrategy';
import { StepProposal } from './components/StepProposal';
import { StepFinal } from './components/StepFinal';
import { FileText, Layers, PenTool, CheckCircle2, ChevronRight } from 'lucide-react';

const INITIAL_STATE: AppState = {
  currentStep: Step.Resources,
  resources: [],
  strategies: [],
  selectedStrategyId: null,
  proposalVersions: [],
  currentProposalVersionId: null,
  chunkSize: 4000,
  creativity: 0.7, // Default creativity
};

const STEPS = [
  { id: Step.Resources, label: '자료 수집', description: '데이터/리서치', icon: FileText },
  { id: Step.Strategy, label: '전략 수립', description: '분석 및 기획', icon: Layers },
  { id: Step.Proposal, label: '제안서 작성', description: '초안 및 수정', icon: PenTool },
  { id: Step.Final, label: '최종 산출물', description: '내보내기', icon: CheckCircle2 },
];

export default function App() {
  const [appState, setAppState] = useState<AppState>(INITIAL_STATE);

  const goToStep = (step: Step) => {
    // Basic validation to prevent jumping ahead without data
    if (step > appState.currentStep && step !== appState.currentStep + 1) {
        // Optional: Allow clicking back, but limit jumping forward
        if (step > Step.Strategy && !appState.selectedStrategyId) return;
    }
    setAppState(prev => ({ ...prev, currentStep: step }));
  };

  const renderStep = () => {
    switch (appState.currentStep) {
      case Step.Resources:
        return (
          <StepResources 
            resources={appState.resources} 
            setResources={(val) => setAppState(prev => ({ ...prev, resources: typeof val === 'function' ? val(prev.resources) : val }))}
            chunkSize={appState.chunkSize}
            setChunkSize={(val) => setAppState(prev => ({ ...prev, chunkSize: val }))}
            creativity={appState.creativity}
            setCreativity={(val) => setAppState(prev => ({ ...prev, creativity: val }))}
            onNext={() => goToStep(Step.Strategy)} 
          />
        );
      case Step.Strategy:
        return (
          <StepStrategy 
            appState={appState}
            setAppState={setAppState}
            onNext={() => goToStep(Step.Proposal)}
            onBack={() => goToStep(Step.Resources)}
          />
        );
      case Step.Proposal:
        return (
          <StepProposal 
            appState={appState}
            setAppState={setAppState}
            onNext={() => goToStep(Step.Final)}
            onBack={() => goToStep(Step.Strategy)}
          />
        );
      case Step.Final:
        return (
          <StepFinal 
            appState={appState}
            onRestart={() => setAppState({ ...INITIAL_STATE, resources: appState.resources })} // Keep resources for ease
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="h-full flex flex-col font-sans">
      {/* Top Navigation Bar (Glassmorphism) */}
      <header className="shrink-0 h-20 px-8 flex items-center justify-between glass-panel z-50 sticky top-0 mx-6 mt-4 rounded-2xl">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-xl flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-indigo-500/30">
            A
          </div>
          <div>
             <h1 className="font-bold text-lg text-slate-900 tracking-tight leading-none">UX Proposal Agent</h1>
             <span className="text-xs font-medium text-slate-500">Intelligent Assistant v1.2</span>
          </div>
        </div>

        {/* Stepper */}
        <nav className="flex items-center">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            const isActive = appState.currentStep === step.id;
            const isCompleted = appState.currentStep > step.id;
            
            return (
              <div key={step.id} className="flex items-center">
                <button 
                  onClick={() => goToStep(step.id)}
                  className={`flex items-center gap-3 px-4 py-2 rounded-xl transition-all duration-300 ${
                    isActive 
                      ? 'bg-indigo-50/80 text-indigo-700 shadow-sm border border-indigo-100' 
                      : isCompleted 
                        ? 'text-slate-600 hover:text-indigo-600' 
                        : 'text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <div className={`
                    w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all
                    ${isActive ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20' : 
                      isCompleted ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-400'}
                  `}>
                    {isCompleted ? <CheckCircle2 size={16} /> : <Icon size={16} />}
                  </div>
                  <div className="text-left hidden md:block">
                    <p className={`text-sm font-bold leading-none ${isActive ? 'text-slate-900' : 'text-slate-500'}`}>{step.label}</p>
                    {isActive && <p className="text-[10px] text-indigo-500 font-medium leading-none mt-1">{step.description}</p>}
                  </div>
                </button>
                
                {index < STEPS.length - 1 && (
                  <div className="w-8 h-px bg-slate-200 mx-2"></div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 px-4 py-2 bg-green-50/50 rounded-full border border-green-100/50 shadow-inner">
           <span className="relative flex h-2 w-2">
             <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
             <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.8)]"></span>
           </span>
           <span className="text-xs font-bold text-green-700 tracking-wider">SYSTEM ONLINE</span>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden p-6">
        <div className="max-w-[1600px] mx-auto h-full animate-fade-in-up">
          {renderStep()}
        </div>
      </main>
    </div>
  );
}
export enum Step {
  Resources = 1,
  Strategy = 2,
  Proposal = 3,
  Final = 4
}

export interface Resource {
  id: string;
  title: string;
  content: string;
  isSelected: boolean;
  type: 'text' | 'file' | 'notebooklm';
  createdAt: number;
  insight?: string; // AI generated preview/summary
  isAnalyzing?: boolean; // Loading state for insight generation
}

export interface StrategyConfig {
  // 1. Basics
  projectName: string;
  industry: string;
  projectType: string;
  devices: string[];

  // 2. Strategy & Goals (Merged with Design/Tech)
  kpis: string[];
  problems: string;
  persona: string;
  competitors: string;
  
  // Merged Design & Tech/Publishing Inputs
  moods: string[];
  primaryColor: string;
  references: string; // Design References
  referenceUrls: string; // New: Reference Sites URL
  publishingReferences: string; // New: Publishing specific requirements
  techStack: string;
  budget: string;
  timeline: string;
}

export interface Requirement {
  id: string;
  code: string; // e.g. REQ-SVC-001
  category: 'Planning' | 'Process' | 'Design' | 'Publishing' | 'General';
  description: string;
  source?: string; // New field for traceability
  matchRate?: number; // 0-100 Consistency Score with original source
  isSelected: boolean;
}

export interface CompetitorAnalysis {
  name: string;
  details: {
    service: string; // Key features, flow
    design: string;  // Visual, layout
    content: string; // Tone, IA
  };
  swot: {
    strengths: string;
    weaknesses: string;
  };
  strategy_implication: string; // Direction for our service
}

export interface StrategyOption {
  id: string;
  title: string;
  summary: string;
  
  // 1. Project Overview & Definition
  projectInfo: {
    overview: string; // Impact one-liner
    scope: string;
    goals: string[]; // 5 specific goals
    strategy_direction: string;
    expected_effects: string[];
  };

  // 2. Analysis
  analysis: {
    as_is_review: string;
    competitors: CompetitorAnalysis[]; // Detailed analysis
    ux_insights: string[]; // 5 directions
  };

  // 3. LLM Interviews
  interviews: {
    target_criteria: string;
    personas: { name: string; definition: string; purpose: string; validation_focus: string }[];
    questions: { category: string; goal: string; question: string }[];
    results: { voc: string; insight: string }[];
  };

  // 4. Implementation Strategies
  implementation: {
    ui_ux_strategy: string; 
    detailed_service_plan: string[];
    design_strategy: { trend: string; concept: string; strategy: string };
    publishing_strategy: string;
  };
}

export interface StrategySelection {
  projectInfoId: string | null;
  analysisId: string | null;
  interviewsId: string | null;
  implementationId: string | null;
}

export interface Strategy {
  id: string;
  config: StrategyConfig; // Stores the input configuration
  
  // New Workflow Data
  generatedRequirements?: Requirement[];
  generatedOptions?: StrategyOption[];
  
  // Granular Selection State
  selectionState?: StrategySelection; 
  
  content: string; // Final Markdown output
  createdAt: number;
}

export interface ProposalVersion {
  id: string;
  content: string;
  note: string; // "Initial Draft", "Refined by user", etc.
  createdAt: number;
}

export interface AppState {
  currentStep: Step;
  resources: Resource[];
  strategies: Strategy[];
  selectedStrategyId: string | null;
  proposalVersions: ProposalVersion[];
  currentProposalVersionId: string | null;
  chunkSize: number;
  creativity: number; // 0.0 to 1.0
}
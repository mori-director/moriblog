import { GoogleGenAI, HarmBlockThreshold, HarmCategory, GenerateContentResponse } from "@google/genai";
import { StrategyConfig, Requirement, StrategyOption } from "../types";

const apiKey = import.meta.env.VITE_GEMINI_API_KEY || '';

const ai = new GoogleGenAI({ apiKey });

// Helper to sanitize and parse JSON from LLM response
const cleanAndParseJSON = (text: string) => {
  try {
    // Remove markdown code blocks if present
    let cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleanText);
  } catch (e) {
    console.error("JSON Parse Error:", e);
    console.error("Raw Text:", text);
    throw new Error("Failed to parse AI response.");
  }
};

const safetySettings = [
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
];

// --- RETRY LOGIC START ---
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Wraps an async operation with exponential backoff retry logic.
 * Specifically targets 429/Quota errors.
 */
async function callWithRetry<T>(
  operation: () => Promise<T>, 
  retries = 3, 
  delay = 2000
): Promise<T> {
  try {
    return await operation();
  } catch (error: any) {
    const msg = error.message?.toLowerCase() || '';
    // Check for common quota/rate limit error signatures
    const isQuotaError = msg.includes('429') || 
                         msg.includes('quota') || 
                         msg.includes('too many requests') || 
                         msg.includes('resource_exhausted') ||
                         msg.includes('exceeded');

    if (retries > 0 && isQuotaError) {
      console.warn(`⚠️ API Quota hit. Retrying in ${delay}ms... (${retries} attempts left)`);
      await wait(delay);
      // Double the delay for the next attempt (Exponential Backoff)
      return callWithRetry(operation, retries - 1, delay * 2);
    }

    // If all retries fail or it's a different error, throw a user-friendly message
    if (isQuotaError) {
      throw new Error("API 사용량이 일시적으로 초과되었습니다. 약 1분 후 다시 시도해주세요. (Quota Exceeded)");
    }
    throw error;
  }
}
// --- RETRY LOGIC END ---

export const analyzeResource = async (
  content: string, 
  options: { temperature: number; chunkSize: number } = { temperature: 0.2, chunkSize: 5000 }
): Promise<string> => {
  if (!apiKey) return "API Key missing";

  const model = 'gemini-3-flash-preview';
  
  // Truncate content based on chunkSize setting
  const limit = options.chunkSize;
  const truncatedContent = content.length > limit ? content.substring(0, limit) + "...(truncated)" : content;

  const prompt = `
Analyze the provided document text.
**CRITICAL INSTRUCTION**: The analysis MUST prioritize **UX (UI, UX, Planning, Service Planning, Design, Publishing)** perspectives for a Proposal (RFP Response).

Structure the output exactly as follows in **Korean**:

**[프로젝트 핵심]**
- (Summarize core goals/background)

**[주요 요구사항]**
- (List functional/non-functional requirements)
- **IMPORTANT**: If explicit UX/UI requirements are missing, you MUST infer them based on the context (e.g., target audience, service type) BUT you must explicitly state the inference source (e.g., "Inferred from RFP p.5 context", "Deduced from service flow").
- If absolutely NO UX-related content or inference is possible, write exactly: "[UX관련 내용을 확인할수 없어 표시하지 않음]"

**[고객 니즈 및 페인포인트]**
- (Client's hidden desires or user pain points)

**[제약 사항 (일정/기술/예산)]**
- (Specific constraints. If none, '특이사항 없음')

**[기타 의견]**
- (Competitors mentioned, Benchmarking targets, Web Accessibility requirements, Compliance, etc.)

Text to analyze:
${truncatedContent}
`;

  try {
    // Add a race against timeout to prevent indefinite hanging
    const timeoutPromise = new Promise<never>((_, reject) => 
      setTimeout(() => reject(new Error("Analysis Timed Out")), 40000)
    );

    const apiCall = callWithRetry<GenerateContentResponse>(() => ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        temperature: options.temperature,
        safetySettings
      }
    }));

    const response = await Promise.race([apiCall, timeoutPromise]);
    
    // Safety check for empty response
    if (!response.text) return "분석 결과가 비어있습니다.";
    return response.text.trim();

  } catch (error: any) {
    console.error("Resource Analysis Error:", error);
    if (error.message === "Analysis Timed Out") {
       return "자료량이 많아 분석 시간이 초과되었습니다. 핵심 키워드 위주로 다시 시도하거나, 텍스트를 나누어 입력해주세요.";
    }
    return "분석 중 오류가 발생했습니다. (잠시 후 다시 시도해주세요)";
  }
};

// Magic Auto-fill feature
export const recommendConfig = async (
  projectName: string,
  industry?: string,
  context?: string
): Promise<Partial<StrategyConfig>> => {
  if (!apiKey) throw new Error("API Key is missing.");
  const model = 'gemini-3-flash-preview';

  let prompt = '';

  if (context && context.trim().length > 0) {
    prompt = `
    Analyze the provided Project Context (RFP, Resources) and extract a realistic UX Strategy Configuration in JSON format.
    
    Context:
    ${context.substring(0, 25000)}

    Return ONLY the JSON object with the following keys (values in Korean where appropriate):
    {
      "projectName": "String",
      "industry": "String",
      "projectType": "String",
      "devices": ["String"],
      "kpis": ["String"],
      "problems": "String",
      "persona": "String",
      "competitors": "String",
      "moods": ["String"],
      "primaryColor": "String (Hex code)",
      "techStack": "String",
      "budget": "String",
      "timeline": "String",
      "references": "String (Design style references)",
      "referenceUrls": "String (URLs mentioned in context)",
      "publishingReferences": "String (Accessibility, Standards mentioned)"
    }
    Do not include markdown code blocks. Just the JSON.
    `;
  } else {
    prompt = `
    Based on the Project Name: "${projectName}" ${industry ? `and Industry: "${industry}"` : ''},
    Suggest a realistic UX Strategy Configuration in JSON format.
    
    Return ONLY the JSON object with the following keys:
    {
      "industry": "String (e.g., Finance, Commerce)",
      "projectType": "String (e.g., Renewal, New Build)",
      "devices": ["String", "String"],
      "kpis": ["String", "String"],
      "problems": "String (1 sentence describing current pain points)",
      "persona": "String (Brief target audience description)",
      "competitors": "String (List of potential competitors)",
      "moods": ["String", "String"],
      "primaryColor": "String (Hex code)",
      "techStack": "String",
      "budget": "String",
      "timeline": "String",
      "references": "String",
      "referenceUrls": "String",
      "publishingReferences": "String"
    }
    Do not include markdown code blocks. Just the JSON.
    Ensure the content is in Korean.
    `;
  }

  try {
    const response = await callWithRetry<GenerateContentResponse>(() => ai.models.generateContent({
      model,
      contents: prompt,
      config: { 
        responseMimeType: "application/json",
        safetySettings
      }
    }));
    
    if (response.text) {
      return cleanAndParseJSON(response.text);
    }
    return {};
  } catch (error) {
    console.error("Config Recommendation Error:", error);
    return {};
  }
};

// STEP 2-A: Generate Requirements with Tracking Codes
export const generateRequirements = async (
  context: string,
  config: StrategyConfig
): Promise<Requirement[]> => {
  if (!apiKey) throw new Error("API Key is missing.");
  const model = 'gemini-3-pro-preview';

  const prompt = `
  Act as a Lead UX Consultant for a top-tier Digital Agency.
  You are tasked with creating a **Professional Requirements Traceability Matrix (RTM)** based on the provided resources.

  **CRITICAL GOAL**: Perform an **exhaustive** analysis to ensure NO requirements are missing.
  
  **INSTRUCTIONS**:
  1. **Deep Extraction**: Do not just skim. Look for explicit functional requirements, non-functional requirements (performance, security), and implied UX needs. **You MUST extract AS MANY requirements as possible (aim for at least 15-20 items across all categories). Do not artificially limit the list to 5 items.**
  2. **Ambiguity Handling**: If a requirement is implied but not explicitly stated, YOU MUST INCLUDE IT, but mark it with a lower 'matchRate' (consistency score).
  3. **Gap Analysis**: If the context suggests a feature is needed (e.g., "E-commerce" implies "Cart" and "Payment") but the document doesn't explicitly list it, include it as an "Implied Requirement".
  4. **Categorization**: 
     - 'Planning' (Service Policy, IA, Data, Admin)
     - 'Design' (GUI, Style, Interaction, Brand)
     - 'Publishing' (HTML/CSS, Accessibility, Mobile Adaptability)
     - 'Process' (QA, Deliverables, Schedule, PM Tools)

  Context Resources:
  ${context}

  Project Configuration:
  Project: ${config.projectName}
  Industry: ${config.industry}
  Problems: ${config.problems}

  Output Format (JSON Array):
  [
    {
      "id": "req-unique-id",
      "code": "String (e.g., REQ-PLN-01)",
      "category": "Planning" | "Process" | "Design" | "Publishing",
      "description": "String (Korean - Detailed description. Use professional terminology.)",
      "source": "String (Source filename/title or 'Implied/General Context')",
      "matchRate": Number (0-100. How explicitly is this stated in the source? 100=Explicit Quote, 80=Strongly Implied, 50=Contextual Deduction, <50=Suggestion for completeness)"
    }
  ]
  `;

  try {
    const response = await callWithRetry<GenerateContentResponse>(() => ai.models.generateContent({
      model,
      contents: prompt,
      config: { 
        responseMimeType: "application/json",
        safetySettings
      }
    }));
    
    if (response.text) {
      const raw = cleanAndParseJSON(response.text);
      if (Array.isArray(raw)) {
        return raw.map((r: any) => ({ ...r, isSelected: true }));
      }
    }
    return [];
  } catch (error: any) {
    console.error("Requirement Generation Error:", error);
    throw new Error(error.message || "요구사항 생성 실패");
  }
};

// STEP 2-B: Generate Strategy Options (Detailed Structure)
export const generateStrategyOptions = async (
  config: StrategyConfig,
  selectedRequirements: Requirement[],
  instruction?: string // NEW: Optional refinement instruction
): Promise<StrategyOption[]> => {
  if (!apiKey) throw new Error("API Key is missing.");
  const model = 'gemini-3-pro-preview';

  const reqList = selectedRequirements.map(r => `[${r.code}] ${r.description}`).join('\n');

  const prompt = `
  Based on the Project Configuration and **STRICTLY** the Selected Requirements, propose 3 Distinct UX Strategy Directions.
  
  Project: ${config.projectName}
  Industry: ${config.industry}
  Competitors (User Input): ${config.competitors}
  Mood: ${config.moods.join(', ')}
  Design References: ${config.references}
  Reference URLs: ${config.referenceUrls}
  Publishing Constraints: ${config.publishingReferences}

  ${instruction ? `
  === USER REFINEMENT INSTRUCTIONS (HIGHEST PRIORITY) ===
  The user has requested the following changes to the strategy options. 
  You MUST regenerate the options reflecting these specific instructions:
  "${instruction}"
  ` : ''}

  === SELECTED REQUIREMENTS (STRICT CONSTRAINT) ===
  The following list contains the ONLY requirements you are allowed to address. 
  **DO NOT hallucinate or add new functional requirements that are not derived from this list.**
  You must build your strategy strategies based ONLY on these selected items.
  ${reqList}

  === INSTRUCTIONS ===
  For each option, you MUST strictly follow this structure:

  1. **Project Info**:
     - Overview: Impactful one-liner summary.
     - Scope: Define scope clearly based on the selected requirements.
     - Goals: 5 specific goals.
     - Expected Effects: Quantitative/Qualitative.

  2. **Analysis**:
     - As-Is Review: Analyze current site/service.
     - **Competitors**: You must identify **EXACTLY 4** key competitors suitable for this specific strategy option. For each, you MUST provide DETAILED analysis:
         - **Service**: Key features, user flows, service logic.
         - **Design**: Visual concepts, layout, UI patterns, color usage.
         - **Content**: Tone & manner, information architecture, microcopy.
         - **SWOT**: Key Strengths and Weaknesses.
         - **Implication**: Strategic direction for our service based on this analysis.
     - UX Insights: 5 specific directions.

  3. **LLM Interviews**:
     - Target Criteria: Define how LLM selected targets.
     - Personas: Define **EXACTLY 4** distinct representative personas suitable for this strategy.
     - Question Design: Category, Goal, Question.
     - Results: Simulated VOC and Insights.

  4. **Implementation**:
     - UI/UX Strategy: Summary.
     - Detailed Service Plan: Specific items mapping back to the selected requirements.
     - Design Strategy: Trends, Concept (referencing Mood/Refs), Strategy.
     - Publishing Strategy: Standards, Accessibility, Tech constraints.

  Create 3 options:
  - Option 1: Standard/Safe (Best practice focus)
  - Option 2: Innovative/Aggressive (Trend & Tech focus)
  - Option 3: Efficient/MVP (Cost & Speed focus)
  
  Return ONLY a JSON array of objects.
  Schema:
  [
    {
      "id": "opt-1",
      "title": "String",
      "summary": "String",
      "projectInfo": {
        "overview": "String",
        "scope": "String",
        "goals": ["String"],
        "strategy_direction": "String",
        "expected_effects": ["String"]
      },
      "analysis": {
        "as_is_review": "String",
        "competitors": [
           { 
             "name": "String", 
             "details": {
                "service": "String",
                "design": "String",
                "content": "String"
             },
             "swot": {
                "strengths": "String",
                "weaknesses": "String"
             },
             "strategy_implication": "String"
           }
        ],
        "ux_insights": ["String"]
      },
      "interviews": {
        "target_criteria": "String",
        "personas": [
           { "name": "String", "definition": "String", "purpose": "String", "validation_focus": "String" }
        ],
        "questions": [
           { "category": "String", "goal": "String", "question": "String" }
        ],
        "results": [
           { "voc": "String", "insight": "String" }
        ]
      },
      "implementation": {
        "ui_ux_strategy": "String",
        "detailed_service_plan": ["String"],
        "design_strategy": { "trend": "String", "concept": "String", "strategy": "String" },
        "publishing_strategy": "String"
      }
    }
  ]
  Ensure ALL content is in Korean.
  `;

  try {
    const response = await callWithRetry<GenerateContentResponse>(() => ai.models.generateContent({
      model,
      contents: prompt,
      config: { 
        responseMimeType: "application/json",
        safetySettings
      }
    }));
    
    if (response.text) {
      return cleanAndParseJSON(response.text);
    }
    return [];
  } catch (error: any) {
    console.error("Strategy Option Generation Error:", error);
    throw new Error(error.message || "전략 옵션 생성 실패");
  }
};

// STEP 2-C: Generate Final Strategy Report (Markdown)
// This now accepts a "Composite Strategy" object constructed from mixed selections
export const generateStrategy = async (
  context: string,
  config: StrategyConfig,
  compositeData: any, // This is the mixed/matched object
  selectedRequirements: Requirement[],
  refinementInstruction?: string,
  temperature: number = 0.7,
  existingReportContent?: string // Optional: for refining existing report
): Promise<string> => {
  if (!apiKey) throw new Error("API Key is missing.");

  const model = 'gemini-3-pro-preview';
  
  const systemInstruction = `You are a Senior UX Strategist creating a professional SI Proposal Strategy Document.
The output MUST be in Korean Markdown format.
You must use the provided structured data to build the report.

Structure:
I. 사업 개요 (Project Overview)
   1.1 사업의 이해 및 목적 (Impact Summary & Goals)
   1.2 구축 범위 (Scope)
   1.3 기대 효과 (Expected Effects)

II. 현황 및 환경 분석 (Discovery & Analysis)
   2.1 현행 서비스 분석 (As-Is Review)
   2.2 경쟁사 분석 (Competitor Analysis)
       - For each competitor, detail: Service, Design, Content, Strengths/Weaknesses, and Strategic Implications.
       - **종합 비교 분석 (Comparison Table)**: Create a markdown table comparing competitors vs. our strategy (Key Features, UX, Strength, Weakness).
   2.3 UX 인사이트 도출 (Key Insights)

III. 타겟 페르소나 및 인터뷰 (LLM Interviews)
   3.1 인터뷰 대상 및 기준 (Target Criteria)
   3.2 대표 페르소나 정의 (Personas)
   3.3 인터뷰 질문 설계 및 결과 (Questions & VOC)
   3.4 인터뷰 시사점 (Interview Insights)

IV. UX 전략 및 구현 방안 (Strategy & Implementation)
   4.1 UI/UX 전략 구현 방안 (Strategy Summary)
   4.2 상세 서비스 방안 (Detailed Service Plan)
   4.3 디자인 전략 (Design Concept & Trends)
   4.4 퍼블리싱 및 개발 가이드 (Publishing Strategy)

V. 요구사항 추적표 (Requirements Traceability)
   - List the requirements with codes in a table format.

Tone: Professional, Logical, Persuasive, Hooking.
`;

  const reqTable = selectedRequirements.map(r => `| ${r.code} | ${r.category} | ${r.description} |`).join('\n');
  const optionsContext = JSON.stringify(compositeData, null, 2);

  let prompt = '';

  if (existingReportContent && refinementInstruction) {
     // Refinement Mode
     prompt = `
You are refining an existing Strategy Report.

=== EXISTING REPORT ===
${existingReportContent}

=== REFINEMENT INSTRUCTIONS ===
${refinementInstruction}

Please rewrite the report in Korean Markdown, incorporating the instructions while maintaining the professional structure and existing valuable content.
`;
  } else {
    // Generation Mode
    prompt = `
Context Resources:
${context.substring(0, 30000)}

=== Project Configuration ===
Project Name: ${config.projectName}
KPIs: ${config.kpis.join(', ')}

=== COMPOSITE STRATEGY DATA (Synthesized from multiple options) ===
${optionsContext}

=== INSTRUCTION ===
This data is a mix of different strategy options selected by the user.
- Synthesize them into ONE cohesive, best-in-class strategy report.
- Ensure smooth transitions between sections even if they come from different original options.
- The 'Comparison Table' in section II is critical.

=== REQUIREMENTS ===
| Code | Category | Description |
|---|---|---|
${reqTable}

=== USER REFINEMENT INSTRUCTIONS ===
${refinementInstruction ? refinementInstruction : "None"}

Generate the full detailed report now. Ensure high-quality formatting.
`;
  }

  try {
    // Add timeout specifically for Report Generation (60s)
    const timeoutPromise = new Promise<never>((_, reject) => 
      setTimeout(() => reject(new Error("Report Generation Timed Out")), 80000)
    );

    const apiCall = callWithRetry<GenerateContentResponse>(() => ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        temperature: temperature,
        safetySettings
      }
    }));

    const response = await Promise.race([apiCall, timeoutPromise]);
    return response.text || "생성된 응답이 없습니다.";
  } catch (error) {
    console.error("Gemini Strategy Generation Error:", error);
    throw error;
  }
};

export const generateProposal = async (
  strategyContent: string,
  refinementInstructions?: string,
  currentProposal?: string,
  temperature: number = 0.7
): Promise<string> => {
  if (!apiKey) throw new Error("API Key is missing.");

  const model = 'gemini-3-pro-preview';
  const isRefining = !!currentProposal;

  const systemInstruction = `You are a Professional Proposal Writer for a top-tier Digital Agency.
Your task is to write a persuasive, professional UX Proposal based on a provided UX Strategy.
The output MUST be written in Korean.

Key Requirements:
1. **Hooking Points**: Start with a compelling reason why this proposal wins.
2. **Logical Flow**: Problem -> Analysis -> Strategy -> Solution -> Effect.
3. **Professional Tone**: Use industry-standard terminology.
`;

  let prompt = '';

  if (isRefining) {
    prompt = `
Existing Proposal Draft:
${currentProposal}

Refinement Instructions:
${refinementInstructions}

Please rewrite the proposal in Korean incorporating the refinement instructions while maintaining the professional tone.
`;
  } else {
    prompt = `
Based on the following UX Strategy, write a full project proposal in Korean.

**CRITICAL INSTRUCTION FOR TABLES**:
- When creating tables (especially Competitor Comparison), you MUST use valid Markdown table syntax with proper newlines.
- Example:
| 구분 | 내용 |
| :--- | :--- |
| 항목1 | 설명1 |

Sections:
1. **제안 개요 (Executive Summary)**
   - Impact Summary
   - Key differentiators
2. **사업의 이해 및 분석 (Understanding & Analysis)**
   - Market/Competitor Analysis based on strategy
   - **경쟁사 비교 분석 (Competitor Comparison)**:
     - Must include a **Markdown Table** (605 line check) comparing key competitors.
     - Columns: 구분, 경쟁사 A (바디프랜드), 경쟁사 B (코웨이), 제안사 (세라젬 고도화안).
     - Ensure each row is on a new line.
   - Target Persona & Interview Insights
3. **제안 전략 (Proposed Strategy)**
   - UI/UX Concept
   - Design Strategy
   - Technology/Publishing Approach
4. **상세 수행 방안 (Implementation Plan)**
   - Key Features & Screens
   - Development Methodology
5. **기대 효과 (Expected Outcomes)**

UX Strategy Source:
${strategyContent}
`;
  }

  try {
     // Add timeout specifically for Proposal Generation (80s)
    const timeoutPromise = new Promise<never>((_, reject) => 
      setTimeout(() => reject(new Error("Proposal Generation Timed Out")), 100000)
    );

    const apiCall = callWithRetry<GenerateContentResponse>(() => ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        temperature: temperature,
        safetySettings
      }
    }));

    const response = await Promise.race([apiCall, timeoutPromise]);
    return response.text || "생성된 응답이 없습니다.";
  } catch (error) {
    console.error("Gemini Proposal Generation Error:", error);
    throw error;
  }
};
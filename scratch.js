import fs from 'fs';

let content = fs.readFileSync('services/geminiService.ts', 'utf8');

// 1. Add import
if (!content.includes("import * as Prompts")) {
  content = content.replace('import { StrategyConfig', 'import * as Prompts from "../config/prompts";\nimport { StrategyConfig');
}

// 2. analyzeResource
const analyzeOld = '  const prompt = `\nAnalyze the provided document text.';
const analyzeEnd = '\\${truncatedContent}\n`;';
const analyzeRegex = new RegExp('  const prompt = `\\nAnalyze the provided document text\\.[\\s\\S]*?\\$\\{truncatedContent\\}\\n`;');
content = content.replace(analyzeRegex, '  const prompt = Prompts.getAnalyzeResourcePrompt(truncatedContent);');

// 3. recommendConfig
const recommendRegex = new RegExp('  let prompt = \\'\\';\\n\\n  if \\(context && context\\.trim\\(\\)\\.length > 0\\) \\{[\\s\\S]*?Ensure the content is in Korean\\.\\n    `;\\n  \\}');
content = content.replace(recommendRegex, '  const prompt = Prompts.getRecommendConfigPrompt(projectName, industry, context);');

// 4. generateRequirements
const reqRegex = new RegExp('  const prompt = `\\n  Act as a Lead UX Consultant[\\s\\S]*?\\}\\n  \\]\\n  `;');
content = content.replace(reqRegex, '  const prompt = Prompts.getRequirementsPrompt(context, config);');

// 5. generateStrategyOptions
const optRegex = new RegExp('  const prompt = `\\n  Based on the Project Configuration and[\\s\\S]*?Ensure ALL content is in Korean\\.\\n  `;');
content = content.replace(optRegex, '  const prompt = Prompts.getStrategyOptionsPrompt(config, reqList, instruction);');

// 6. generateStrategy
const strategySysRegex = new RegExp('  const systemInstruction = `You are a Senior UX Strategist creating a professional SI Proposal Strategy Document\\.[\\s\\S]*?Tone: Professional, Logical, Persuasive, Hooking\\.\\n`;');
content = content.replace(strategySysRegex, '  const systemInstruction = Prompts.getStrategyReportSystemPrompt();');

const strategyUserRegex = new RegExp('  let prompt = \\'\\';\\n\\n  if \\(existingReportContent && refinementInstruction\\) \\{[\\s\\S]*?Generate the full detailed report now\\. Ensure high-quality formatting\\.\\n`;\\n  \\}');
content = content.replace(strategyUserRegex, '  const prompt = Prompts.getStrategyReportUserPrompt(context, config, optionsContext, reqTable, refinementInstruction, existingReportContent);');

// 7. generateProposal
const propSysRegex = new RegExp('  const systemInstruction = `You are a Professional Proposal Writer for a top-tier Digital Agency\\.[\\s\\S]*?3\\. \\*\\*Professional Tone\\*\\*: Use industry-standard terminology\\.\\n`;');
content = content.replace(propSysRegex, '  const systemInstruction = Prompts.getProposalSystemPrompt();');

const propUserRegex = new RegExp('  let prompt = \\'\\';\\n\\n  if \\(isRefining\\) \\{[\\s\\S]*?UX Strategy Source:\\n\\$\\{strategyContent\\}\\n`;\\n  \\}');
content = content.replace(propUserRegex, '  const prompt = Prompts.getProposalUserPrompt(strategyContent, currentProposal, refinementInstructions);');


fs.writeFileSync('services/geminiService.ts', content, 'utf8');
console.log("Refactored services/geminiService.ts successfully");

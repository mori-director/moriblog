# 제안서 작성 Agent (RFP Vibe) 프롬프트 및 지침사항 정의서

본 문서는 `services/geminiService.ts` 내에 분산되어 있는 AI 프롬프트와 생성 지침, 그리고 각 단계별 도출 목차를 한 곳에 모아 유지보수가 용이하도록 정리한 문서입니다.

---

## 1. 자료 분석 프롬프트 (Resource Analysis)
**함수명:** `analyzeResource`
**역할:** 업로드된 RFP 및 관련 문서를 바탕으로 UX(UI, 기획, 서비스 기획, 디자인, 퍼블리싱) 관점에서의 핵심 요구사항과 제약사항을 분석합니다.

### 📝 주요 목차 체계
*   **[프로젝트 핵심]**: 프로젝트 핵심 목표 및 배경 요약
*   **[주요 요구사항]**: 기능적/비기능적 요구사항. 명시되지 않았더라도 서비스 타겟이나 유형에 따라 인퍼런스(추론)하여 표시 (출처/추론 근거 표기 필수)
*   **[고객 니즈 및 페인포인트]**: 고객의 숨은 니즈 또는 현재 확인된 페인포인트
*   **[제약 사항 (일정/기술/예산)]**: 명시된 특이 제약사항
*   **[기타 의견]**: 경쟁사, 벤치마킹 대상, 웹 접근성, 컴플라이언스 등 준수사항

---

## 2. 기본 설정 자동완성 프롬프트 (Config Recommendation)
**함수명:** `recommendConfig`
**역할:** 입력된 프로젝트명, 산업군 또는 업로드된 자료(Context)를 바탕으로, 가장 적합한 UX 전략 기본 설정값(JSON)을 자동으로 도출합니다.

### 🎯 주요 추출 항목 (JSON Schema)
*   산업군 (Industry), 프로젝트 유형 (Type - 신규/리뉴얼 등)
*   환경 (Devices), 핵심 지표 (KPIs), 톤앤매너 (Moods)
*   주요 문제점 (Problems), 타겟 페르소나 (Persona), 잠재 경쟁사 (Competitors)
*   주조색 (Primary Color), 기술 스택 (Tech Stack), 예산 및 일정
*   참고 레퍼런스 및 퍼블리싱(접근성 등) 제약사항

---

## 3. 요구사항 모델링 (Requirements Generation)
**함수명:** `generateRequirements`
**역할:** 수석 UX 컨설턴트의 입장에서 누락 없는 '전문적인 요구사항 추적표(RTM)'를 생성합니다. 암묵적 요구사항까지 Gap Analysis를 통해 추론합니다.

### 🗂️ 요구사항 분류 체계 (Category)
1.  **Planning (기획)**: 서비스 정책, IA, 데이터, 관리자 기능 등
2.  **Design (디자인)**: GUI, 스타일, 인터랙션, 브랜드 가이드 등
3.  **Publishing (퍼블리싱)**: HTML/CSS, 웹 접근성, 모바일 적응성 등
4.  **Process (관리/기타)**: QA 체계, 산출물, 일정, 방법론 등

### 📌 요구사항 도출 속성
*   **Requirement ID / Code** (예: REQ-PLN-01)
*   **Description**: 전문 용어로 작성된 상세 요구사항 정의
*   **Source**: 문헌 내 출처 (없을 시 '일반적 문맥/추론'으로 명시)
*   **MatchRate**: 일치율/신뢰도 (100: 명시적 기재, 80: 강한 추론, 50: 문맥적 제안)

---

## 4. 전략 옵션 도출 프롬프트 (Strategy Options)
**함수명:** `generateStrategyOptions`
**역할:** 선택된 요구사항(RTM)에 기반하여 타당하고 구별되는 3가지 UX 전략 방향(Standard, Innovative, Efficient)을 제시합니다.

### 📑 전략 옵션 필수 포함 항목
1.  **Project Info (프로젝트 정보)**
    *   Overview, Scope, Goals(5개), Expected Effects
2.  **Analysis (분석 및 인사이트)**
    *   As-Is Review
    *   **Competitors (경쟁사 4곳 필수)**: 서비스 분석, 디자인, 콘텐츠, SWOT, 전략적 시사점
    *   UX Insights (5개 방향성)
3.  **LLM Interviews (가상 인터뷰 및 페르소나)**
    *   Target Criteria 및 대표 페르소나 4명 정의 (Validation Focus 포함)
    *   Question Design & Results (VOC 및 도출 인사이트)
4.  **Implementation (구현 방안)**
    *   UI/UX Strategy / Detailed Service Plan
    *   Design Strategy (트렌드, 컨셉) / Publishing Strategy

---

## 5. 최종 전략 리포트 작성 (Strategy Report)
**함수명:** `generateStrategy`
**역할:** 선택적 조합(Composite)으로 결정된 전략 옵션과 요구사항들을 종합하여, 전문적이고 설득력 있는 한글 Markdown 전략 기획서를 작성합니다. 

### 📓 리포트 작성 목차 (Markdown 구조)
*   **I. 사업 개요** (목적, 범위, 기대효과)
*   **II. 현황 및 환경 분석** (현행 분석, 경쟁사 종합 비교 분석 표, UX 인사이트)
*   **III. 타겟 페르소나 및 인터뷰** (페르소나 정의, 가상 VOC 결과, 시사점)
*   **IV. UX 전략 및 구현 방안** (UI/UX 요약, 상세 서비스 방안, 디자인/퍼블리싱 가이드)
*   **V. 요구사항 추적표** (선택된 요구사항 매핑 테이블)

---

## 6. 제안서 산출 프롬프트 (Proposal Generation)
**함수명:** `generateProposal`
**역할:** 도출된 전략 리포트를 기반으로, Agency 입장에서 고객을 설득하기 위한 최종 제안서를 산출합니다.

### 📊 제안서 구성 목차
1.  **제안 개요 (Executive Summary)**: 수주를 위한 후킹(Hooking) 포인트 및 차별화 요약
2.  **사업의 이해 및 분석**: 경쟁사 비교 분석 (반드시 Markdown 다단 표 포맷 준수), 페르소나 기반 시장 분석
3.  **제안 전략**: UI/UX 컨셉, 디자인 및 기술 접근 전략
4.  **상세 수행 방안**: 핵심 기능/화면 정의 및 개발 방법론 파이프라인
5.  **기대 효과**: 정량/정성적 도입 성과 

---
*참고: 프롬프트 세부 튜닝은 `src/services/geminiService.ts` 내 각 프롬프트 문자열 템플릿(System Instruction 등)을 수정하여 반영할 수 있습니다.*

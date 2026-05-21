import React, { useState } from 'react';
import { callGemini, SYSTEM_PROMPT, EDIT_SYSTEM, GenerationInput } from './api';

export default function App() {
  const [apiKey, setApiKey] = useState(import.meta.env.VITE_GEMINI_API_KEY || '');
  const [inputs, setInputs] = useState<GenerationInput>({
    product: '',
    keywords: '',
    required: '',
    urls: '',
    mission: '',
    experience: '',
    exampleUrl: 'https://blog.naver.com/photo_maker/223554470930'
  });

  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [result, setResult] = useState<{title: string, tags: string, content: string} | null>(null);
  
  // Revision states
  const [revisionInput, setRevisionInput] = useState('');
  const [historyStack, setHistoryStack] = useState<string[]>([]);
  const [revisionCount, setRevisionCount] = useState(0);
  const [lastRevisionMsg, setLastRevisionMsg] = useState('');

  // Copy status mapping
  const [copyStatus, setCopyStatus] = useState<Record<string, boolean>>({});

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setInputs(prev => ({ ...prev, [name]: value }));
  };

  const parseResponse = (text: string) => {
    const titleMatch = text.match(/###TITLE###\s*([\s\S]*?)\s*###TAGS###/);
    const tagsMatch = text.match(/###TAGS###\s*([\s\S]*?)\s*###CONTENT###/);
    const contentMatch = text.match(/###CONTENT###\s*([\s\S]*?)\s*###END###/);

    if (!contentMatch) {
      // Fallback if formatting is completely broken
      throw new Error("응답 형식을 파싱할 수 없습니다. 다시 시도해 주세요.");
    }

    return {
      title: titleMatch ? titleMatch[1].trim() : '',
      tags: tagsMatch ? tagsMatch[1].trim() : '',
      content: contentMatch[1].trim()
    };
  };

  const generatePrompt = () => {
    return `아래 정보를 바탕으로 블로그 글을 작성해줘.
반드시 본문은 1500자 이상 2000자 이하로 작성하고, 마지막 문장이 완성된 형태로 끝나야 해.

상품명: ${inputs.product}
제목키워드: ${inputs.keywords}
필수키워드: ${inputs.required}
참고URL 분석내용: ${inputs.urls}
필수미션: ${inputs.mission}
실제체험: ${inputs.experience}
내 블로그 참고글(어투 모방용): ${inputs.exampleUrl}`;
  };

  const handleGenerate = async () => {
    if (!inputs.keywords) {
      setError("제목 키워드는 필수 입력 항목입니다.");
      return;
    }

    setError(null);
    setLoading(true);
    setResult(null);
    setHistoryStack([]);
    setRevisionCount(0);
    setLastRevisionMsg('');

    try {
      if (inputs.urls) {
        const urlLines = inputs.urls.split('\n').filter(u => u.trim() !== '');
        for (let i = 0; i < urlLines.length; i++) {
          setLoadingText(`참고 URL 분석 중... (${i + 1}/${urlLines.length})`);
          // simulate a small delay to show progress visually
          await new Promise(r => setTimeout(r, 300)); 
        }
      }

      setLoadingText("블로그 글 생성 중...");
      const prompt = generatePrompt();
      const rawResponse = await callGemini(apiKey, SYSTEM_PROMPT, prompt);
      
      const parsed = parseResponse(rawResponse);
      setResult(parsed);
      
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
      setLoadingText('');
    }
  };

  const handleRevision = async () => {
    if (!result || !revisionInput.trim()) return;

    setError(null);
    setLoading(true);
    setLoadingText("글 수정 중...");

    try {
      const prompt = `기존 본문 내용:
${result.content}

수정 요청:
${revisionInput}`;

      const rawResponse = await callGemini(apiKey, EDIT_SYSTEM, prompt);
      const contentMatch = rawResponse.match(/###CONTENT###\s*([\s\S]*?)\s*###END###/);
      
      if (!contentMatch) {
        throw new Error("수정된 응답 형식을 파싱할 수 없습니다.");
      }

      const newContent = contentMatch[1].trim();

      // Save current content to stack
      setHistoryStack(prev => [...prev, result.content]);
      
      setResult(prev => prev ? { ...prev, content: newContent } : null);
      setRevisionCount(prev => prev + 1);
      setLastRevisionMsg(revisionInput.length > 30 ? revisionInput.substring(0, 30) + "..." : revisionInput);
      setRevisionInput('');

    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
      setLoadingText('');
    }
  };

  const handleUndo = () => {
    if (historyStack.length === 0 || !result) return;
    
    const prevContent = historyStack[historyStack.length - 1];
    setHistoryStack(prev => prev.slice(0, -1));
    setResult(prev => prev ? { ...prev, content: prevContent } : null);
  };

  const copyText = (text: string, sectionKey: string) => {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try { document.execCommand("copy"); } catch {}
    document.body.removeChild(ta);
    try { navigator.clipboard.writeText(text); } catch {}

    setCopyStatus(prev => ({ ...prev, [sectionKey]: true }));
    setTimeout(() => {
      setCopyStatus(prev => ({ ...prev, [sectionKey]: false }));
    }, 2000);
  };

  const renderBadge = (content: string) => {
    const len = content.replace(/\s/g, '').length;
    const charCount = content.length;
    const isGood = charCount >= 1500 && charCount <= 2000;
    
    return (
      <span className={`badge ${isGood ? 'success' : 'warning'}`}>
        {charCount}자
      </span>
    );
  };

  return (
    <div className="app-container">
      {/* API Key Config */}
      <div className="api-key-input">
        <label className="form-label" style={{ marginBottom: 0 }}>API Key</label>
        <input 
          type="password" 
          className="form-input" 
          value={apiKey} 
          onChange={e => setApiKey(e.target.value)}
          placeholder="Gemini API Key를 입력하세요" 
        />
      </div>

      {error && (
        <div className="error-box">
          <strong>오류 발생:</strong> {error}
        </div>
      )}

      {/* Input Form */}
      <div className="card">
        <h1 className="card-title">블로그 작성 에이전트</h1>
        
        <div className="form-group">
          <label className="form-label">1. 상품명 (선택)</label>
          <input type="text" name="product" className="form-input" value={inputs.product} onChange={handleInputChange} placeholder="리뷰할 상품명" />
        </div>
        
        <div className="form-group">
          <label className="form-label">2. 제목 키워드 <span className="required">*</span></label>
          <input type="text" name="keywords" className="form-input" value={inputs.keywords} onChange={handleInputChange} placeholder="네이버 검색에 유리한 키워드" />
        </div>

        <div className="form-group">
          <label className="form-label">3. 필수 키워드 (선택)</label>
          <input type="text" name="required" className="form-input" value={inputs.required} onChange={handleInputChange} placeholder="본문에 반드시 포함할 키워드" />
        </div>

        <div className="form-group">
          <label className="form-label">4. 참고 URL (선택)</label>
          <textarea name="urls" className="form-textarea" style={{minHeight: '80px'}} value={inputs.urls} onChange={handleInputChange} placeholder="줄바꿈으로 여러 개 입력 가능"></textarea>
        </div>

        <div className="form-group">
          <label className="form-label">5. 필수 미션 (선택)</label>
          <textarea name="mission" className="form-textarea" style={{minHeight: '80px'}} value={inputs.mission} onChange={handleInputChange} placeholder="반드시 언급할 내용"></textarea>
        </div>

        <div className="form-group">
          <label className="form-label">6. 실제 체험 (선택)</label>
          <textarea name="experience" className="form-textarea" value={inputs.experience} onChange={handleInputChange} placeholder="사용자가 직접 경험한 내용"></textarea>
        </div>

        <div className="form-group">
          <label className="form-label">7. 내 블로그 예시글 (어투 참고용 URL 또는 텍스트)</label>
          <input type="text" name="exampleUrl" className="form-input" value={inputs.exampleUrl} onChange={handleInputChange} placeholder="기본 어투를 참고할 본인의 블로그 글 URL 또는 텍스트" />
        </div>

        <button className="btn btn-primary" onClick={handleGenerate} disabled={loading}>
          {loading ? '생성 중...' : '블로그 글 생성하기'}
        </button>

        {loading && <div className="loading-text">{loadingText}</div>}
      </div>

      {/* Results */}
      {result && (
        <div className="card">
          <h2 className="card-title">생성 결과</h2>
          
          <div className="result-section">
            <div className="result-header">
              <span className="result-title">📌 제목</span>
              <button className="btn btn-secondary" onClick={() => copyText(result.title, 'title')}>
                {copyStatus['title'] ? '✓ 복사됨' : '복사하기'}
              </button>
            </div>
            <div className="result-content">{result.title}</div>
          </div>

          <div className="result-section">
            <div className="result-header">
              <span className="result-title">🏷️ 필수 태그</span>
              <button className="btn btn-secondary" onClick={() => copyText(result.tags, 'tags')}>
                {copyStatus['tags'] ? '✓ 복사됨' : '복사하기'}
              </button>
            </div>
            <div className="result-content">{result.tags}</div>
          </div>

          <div className="result-section" style={{marginBottom: 0}}>
            <div className="result-header">
              <div style={{display: 'flex', alignItems: 'center'}}>
                <span className="result-title">📝 본문 내용</span>
                {renderBadge(result.content)}
              </div>
              <button className="btn btn-secondary" onClick={() => copyText(result.content, 'content')}>
                {copyStatus['content'] ? '✓ 복사됨' : '복사하기'}
              </button>
            </div>
            <div className="result-content">{result.content}</div>
          </div>

          {/* Revision controls */}
          <div className="revision-section">
            <label className="form-label">본문 수정 지시</label>
            <div className="revision-controls">
              <input 
                type="text" 
                className="form-input" 
                value={revisionInput} 
                onChange={e => setRevisionInput(e.target.value)} 
                placeholder="예: 마지막 단락을 더 감성적으로" 
                onKeyDown={e => { if (e.key === 'Enter') handleRevision() }}
              />
              <button className="btn btn-primary" style={{width: 'auto'}} onClick={handleRevision} disabled={loading || !revisionInput.trim()}>
                ✅ 수정 적용
              </button>
            </div>
            
            {(historyStack.length > 0 || revisionCount > 0) && (
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <div className="history-info">
                  {revisionCount > 0 && <span>수정 횟수: {revisionCount}회 | 마지막 요청: {lastRevisionMsg}</span>}
                </div>
                {historyStack.length > 0 && (
                  <button className="btn btn-secondary" onClick={handleUndo}>
                    ↩ 되돌리기
                  </button>
                )}
              </div>
            )}
          </div>

        </div>
      )}
    </div>
  );
}
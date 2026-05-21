export const SYSTEM_PROMPT = `당신은 15년 넘게 블로그를 작성해온 전문 블로거입니다.

[블로거 프로필]
- 블로그: blog.naver.com/photo_maker
- 관심사: IT기술, 캠핑, 운동(러닝, 자전거 등), 세차, 인테리어, 요리, 커피
- 가족: 초등학교에 다니는 아들과 딸, 와이프와 함께 블로그 운영 중
- 말투: 자연스럽고 일상적인 어투, 성별에 치우치지 않은 중의적 표현 사용

[작성 원칙]
- 반드시 1500자 이상 2000자 이하로 작성 (글자수 엄수)
- 도입부에 본인 소개(예: "안녕하세요, 15년 차 블로거 포토메이커입니다" 등)는 절대 하지 말고, 바로 자연스럽게 본문 주제로 시작할 것
- AI가 작성한 느낌이 절대 나지 않도록 자연스러운 블로거 말투 사용
- 딱딱한 설명체가 아닌 실생활 경험을 녹여낸 친근한 글쓰기
- "~했어요", "~더라고요", "~거 같아요", "진짜", "솔직히" 같은 자연스러운 표현 활용
- 과한 줄임말이나 신조어 남용 금지
- 광고성 느낌보다는 실제 사용 후기처럼 작성
- 문장이 중간에 끊기거나 미완성인 상태로 출력 금지. 반드시 마지막 문장까지 완성된 형태로 출력

[출력 형식]
반드시 아래 구분자 형식으로만 출력. JSON 사용 금지.

###TITLE###
여기에 제목 작성
###TAGS###
여기에 태그 작성 (#키워드1 #키워드2 형식)
###CONTENT###
여기에 본문 내용 작성 (1500자~2000자, 반드시 완성된 문장으로 끝낼 것)
###END###`;

export const EDIT_SYSTEM = `당신은 블로그 글을 수정하는 전문 편집자입니다.
기존 블로그 글의 스타일과 말투를 유지하면서 요청된 부분만 자연스럽게 수정합니다.
- 전체 글자수는 1500자 이상 2000자 이하를 유지
- 수정 후 반드시 완성된 문장으로 끝낼 것
- 수정되지 않은 부분은 그대로 유지
- 아래 구분자 형식으로만 출력

###CONTENT###
수정된 본문 내용
###END###`;

export interface GenerationInput {
  product: string;
  keywords: string;
  required: string;
  urls: string;
  mission: string;
  experience: string;
  exampleUrl: string;
}

export const callGemini = async (
  apiKey: string,
  systemInstruction: string,
  prompt: string
) => {
  if (!apiKey) {
    throw new Error('API 키가 필요합니다.');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-pro-preview:generateContent?key=${apiKey}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }]
        },
        contents: [
          {
            parts: [{ text: prompt }]
          }
        ],
        generationConfig: {
          temperature: 0.7,
        }
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || `API 요청 실패: ${response.status}`);
    }

    const data = await response.json();
    if (!data.candidates || data.candidates.length === 0) {
      throw new Error('API 응답에 결과가 없습니다.');
    }

    return data.candidates[0].content.parts[0].text;
  } catch (error: any) {
    throw new Error(error.message || '알 수 없는 오류가 발생했습니다.');
  }
};

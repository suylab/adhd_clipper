# adhd_clipper — Planning Doc

> Chrome Extension: AI 대화 중 중요한 내용을 즉시 remark하고, 나중에 export하는 도구

---

## Design Principles

> 제1 사용자는 본인. ADHD 성향의 헤비 AI 유저.
> 타인에게도 쓰이려면: **가볍고 빠르면서, 강력하고 직관적**이어야 한다.

- **Zero friction**: 흐름을 끊지 않는다. 드래그 하나로 시작, 클릭 두 번으로 저장
- **No setup overhead**: 켜자마자 바로 쓸 수 있어야 한다
- **Obvious UI**: 설명서 없이도 쓸 수 있어야 한다
- **Fast feedback**: 저장됐다는 즉각적인 시각 피드백

---

## Problem Statement

AI와 대화하다 보면:
- 중요한 내용을 copy&paste하기 번거롭다
- 그냥 놔두면 세션이 길어지고 나중에 해당 내용만 찾기 어렵다
- 특히 ADHD 성향이 있으면 이 흐름 관리가 더욱 힘들다

---

## Core Idea

Web에서 AI와 대화 중(예: Claude, ChatGPT 등):
1. 기억하고 싶은 텍스트를 **드래그로 하이라이트**
2. 커맨드 입력: `/remark temp1:intro`
   - `temp1`: 사전 정의한 템플릿 이름
   - `intro`: 해당 템플릿 내 섹션/태그
3. 나중에 `/export` 커맨드로 원하는 포맷으로 내보내기

---

## Target Platforms (초기)

- **Remark 대상**: Claude Web (claude.ai), ChatGPT, 추후 확장 가능
- **Export 대상**: Confluence, Notion, PDF

---

## Feature List (논의 중)

### Phase 1 — Core
- [ ] 텍스트 드래그 시 커맨드 입력 UI 표시 (floating bar 등)
- [ ] `/remark <template>:<section>` 커맨드 파싱
- [ ] 템플릿 정의 및 관리 (로컬 저장)
- [ ] Remark된 내용 로컬 저장 (IndexedDB or Chrome Storage)
- [ ] `/export` 커맨드

### Phase 2 — Export
- [ ] Confluence export (Atlassian MCP or REST API)
- [ ] Notion export
- [ ] PDF export

### Phase 3 — UX
- [ ] 템플릿 편집 UI
- [ ] 저장된 remark 목록 뷰어 (popup)
- [ ] 사이트별 자동 감지 (claude.ai, chatgpt.com 등)

---

## Decisions

| 항목 | 결정 | 비고 |
|------|------|------|
| 커맨드 UI 트리거 | **Floating Bar** | 드래그 후 자동 표시. 직관적 |
| Floating Bar 입력 | **드롭다운 선택** | 템플릿 + 섹션을 드롭다운으로 선택 |
| 템플릿 포맷 | **HTML 기반 문서 포맷** | 구조화된 섹션을 HTML로 정의 |
| Remark 단위 | **선택한 텍스트만** | 메시지 버블 전체 X |
| 저장 범위 | **세션별** (우선) | 아래 세션 관리 섹션 참고 |
| 지원 사이트 (초기) | **Claude Web만** | claude.ai 전용, 추후 확장 |

---

## Export

- **MVP**: REST API 직접 호출 (OAuth X, API Key 방식)
- **대상**: Confluence (우선), Notion, PDF (Phase 2)
- **단위**: 세션 1개 = 문서 1개 (미결, 아래 Open Questions 참고)
- **Confluence**: Space + Parent 페이지 지정 후 페이지 생성

---

## Popup UI

현재 세션의 remark 목록 표시:
- remark 항목마다: 섹션명 + 텍스트 미리보기 + 삭제 버튼
- 하단: Export 버튼 (Confluence / Notion / PDF)

```
┌─────────────────────────────┐
│ 📋 현재 세션 remarks         │
│─────────────────────────────│
│ [개념] Transformer는...  🗑 │
│ [관련 용어] Attention이... 🗑│
│ [레퍼런스] https://...    🗑│
│─────────────────────────────│
│  [Export to Confluence]     │
└─────────────────────────────┘
```

---

## Session Management (논의 중)

### 세션이란?
- AI 대화 1개 = 1 세션으로 보는 것이 자연스러움
- Claude: URL이 `/chat/<conversation_id>` 형태로 고정됨 → URL 기반으로 세션 식별 가능
- ChatGPT도 동일 패턴

### 세션 관리 방식 (안)
- **URL 기반 자동 세션 생성**: 새 대화 URL 감지 시 자동으로 세션 생성
- **세션 이름**: 자동(URL ID) or 사용자 지정 가능하게
- **저장소**: Chrome Storage (세션별 key로 관리)

### 결정
- 같은 URL 재방문 시 이전 remark 자동 이어받기
- Extension popup에서 세션 목록 관리
- 오래된 세션 자동 삭제 정책 적용 (기간은 추후 결정, 예: 30일)

---

## Template Structure

MVP는 템플릿 1개 고정. 개발자/연구자가 새로운 개념을 공부할 때 사용하는 구조.

```html
<!-- template: "Concept Study" (MVP 고정 템플릿) -->
<article data-template-id="concept-study" data-template-name="Concept Study">
  <section data-section-id="concept" data-section-name="개념">
    <!-- 핵심 개념 정의 -->
  </section>
  <section data-section-id="terms" data-section-name="관련 용어">
    <!-- 관련 용어 설명 -->
  </section>
  <section data-section-id="diagram" data-section-name="전체 다이어그램">
    <!-- 다이어그램 이미지 or 텍스트 -->
  </section>
  <section data-section-id="diagram-desc" data-section-name="다이어그램 설명">
    <!-- 다이어그램 상세 설명 -->
  </section>
  <section data-section-id="reference" data-section-name="레퍼런스">
    <!-- 참고 자료 -->
  </section>
</article>
```

**Floating Bar 드롭다운 흐름:**
1. 드래그 → Floating Bar 표시
2. 드롭다운: 섹션 선택 (개념 / 관련 용어 / 전체 다이어그램 / 다이어그램 설명 / 레퍼런스)
3. 확인 → 선택 텍스트가 해당 섹션에 저장

> MVP에서는 템플릿이 1개 고정이므로 템플릿 선택 드롭다운 불필요. 섹션 선택만 표시.

---

## Tech Stack (초안)

- Chrome Extension Manifest V3
- Vanilla JS or React (content script)
- Chrome Storage API (로컬 저장)
- Export: Atlassian REST API, Notion API, jsPDF

---

## Notes

- 프로젝트명: `adhd_clipper`
- GitHub: https://github.com/suylab/adhd_clipper
- 논의 시작일: 2026-04-08

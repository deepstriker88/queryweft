# queryweft — API 문서 업그레이드 전 쿼리 배열 점검

## 한 줄 요약
API 문서를 Swagger 2.0에서 OpenAPI 3.0으로 옮기기 전에, **쿼리 문자열로 목록(배열)을 보내는 곳**이 어떻게 바뀌는지 미리 짚어 주는 검사 도구입니다.

## 핵심 기능
- Swagger 2.0 JSON에서 쿼리 배열 파라미터를 찾아, OpenAPI 3.0에서 이어 가야 할 설정(`style: form`, `explode: false` 등)을 알려 줍니다.
- 탭 구분 배열이나 `$ref` 참조처럼 사람이 직접 봐야 하는 항목은 `reviewRequired`로 표시합니다.
- 결과 위치는 입력 문서 안의 JSON Pointer로 알려 줍니다.
- `queryweft --compare`로 옮기기 전(before)과 후(after) 문서를 비교할 수 있습니다.
- 종료 코드: 0 검토 필요 없음, 1 직접 검토 항목 있음, 2 입력 오류. 외부 전송 없음.

## 사용법
1. Node.js 22 이상을 준비합니다.
2. GitHub 릴리스 v0.1.0 ZIP 안의 패키지를 설치합니다.

```sh
npm install --offline --ignore-scripts ./queryweft-0.1.0.tgz
```

3. Swagger 2.0 JSON을 표준 입력으로 넣고 실행합니다.

```sh
npx --no-install queryweft < swagger.json > serialization-review.json
```

## 현재 상태
- **GitHub 릴리스만 있음:** v0.1.0 ZIP(`queryweft-0.1.0-local.zip`)으로 배포됩니다. npm에는 아직 게시되지 않았습니다(2026-12-30 확인).
- 무료·MIT. 마지막 코드 커밋 2026-11-26.
- 주의: 문서를 변환해 주는 도구가 아니고, 참조(`$ref`) 안을 따라가 확인하지도 않습니다. 입력은 UTF-8 JSON만 받습니다(YAML 불가).

## 더 보기
- [CHANGELOG.md](CHANGELOG.md) · [SECURITY.md](SECURITY.md)

# 비트 컬렉트

비트 컬렉트는 동아리 공연 MR 후보를 듣고 곡별 참여자 명단을 함께 편집하는 웹 앱입니다. React, Vite, TypeScript, Tailwind CSS로 작성했고, 재생에는 HTML5 Audio를 사용합니다. 음원과 목록은 Cloudflare Pages가 제공하며 참여자 명단은 Cloud Firestore에 저장합니다.

## 로컬 실행

Node.js 22와 npm이 필요합니다. `.env.example`을 `.env`로 복사한 뒤 아래의 Firebase 값을 채우세요. Firebase 설정 없이도 MR 목록과 음원 재생을 확인할 수 있습니다. 음원이 없는 새 작업 사본에는 빈 목록이 표시됩니다.

```sh
npm ci
npm run dev
```

```sh
npm test
npm run typecheck
npm run build
npm run preview
```

`dev`와 `build`는 실행 전에 `.generated-public`에 음원 목록과 재생용 파일을 생성합니다. 개발 서버를 켜 둔 상태에서 파일을 바꿨다면 `npm run music:generate`를 실행하거나 개발 서버를 다시 시작하세요. 테스트에는 임시로 생성한 파일만 사용합니다.

## Firebase 설정

1. [Firebase 콘솔](https://console.firebase.google.com/)에서 프로젝트를 만들고 요금제가 **Spark**인지 확인합니다.
2. Cloud Firestore에서 **Standard** 에디션의 `(default)` 데이터베이스를 선택하고, 운영 모드로 만듭니다. 사용할 지역을 지정합니다. [Firestore 시작 가이드](https://firebase.google.com/docs/firestore/quickstart)
3. 프로젝트 설정의 **내 앱**에서 웹 앱 `</>`를 추가합니다. SDK 설정의 `apiKey`, `projectId`, `appId`를 각각 `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`에 입력합니다. 이 값은 브라우저 번들에 포함되는 공개 웹 설정입니다. 관리자 키는 저장소나 배포 환경에 넣지 마세요.
4. Cloud Firestore의 **규칙** 탭에 [firestore.rules](./firestore.rules)를 붙여 넣고 게시합니다. `songs` 컬렉션과 각 곡 문서는 첫 참여자 등록 시 생성됩니다.

로컬에서 운영 데이터 없이 테스트하려면 Java와 Firebase CLI를 준비하고 `npx firebase-tools emulators:start --only firestore --project demo-beat-collect`를 실행합니다. 별도 터미널에서 `npm run test:firestore`로 동시 편집, 실시간 동기화, 새 접속에서의 데이터 유지와 보안 규칙을 확인할 수 있습니다. 웹 화면을 연결하려면 `.env`에서 `VITE_FIRESTORE_EMULATOR=127.0.0.1:8080`을 설정해 개발 서버를 시작합니다. 실제 프로젝트 ID를 비워 두면 앱은 `demo-beat-collect`를 사용합니다. `VITE_FIRESTORE_EMULATOR`는 개발 모드에만 적용합니다.

### 선택 설정 · Firebase App Check

기본값은 사용 안 함입니다. 적용하려면 Google Cloud에서 배포 도메인을 등록한 웹용 점수 기반 reCAPTCHA Enterprise 키를 만든 후, Firebase App Check에서 웹 앱을 해당 키로 등록합니다. `VITE_FIREBASE_APPCHECK_SITE_KEY`를 설정하여 다시 배포하고 App Check 지표로 정상 요청을 확인합니다. 그 뒤 Firestore 적용을 활성화할 수 있습니다. 승인된 웹사이트에서도 모든 방문자가 명단을 편집할 수 있으며, App Check는 앱의 출처를 확인하는 보조 수단입니다. reCAPTCHA Enterprise 무료 한도와 프로젝트 설정을 확인하고 Spark를 유지하세요. 결제 등록이 필요한 설정은 사용하지 마세요. [설정 가이드](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider) · [App Check 할당량](https://firebase.google.com/docs/app-check)

## GitHub 및 Cloudflare Pages 배포

1. GitHub에서 빈 저장소를 만듭니다. 이 폴더를 새 Git 저장소로 초기화하는 경우 아래 명령을 실행합니다. `OWNER`와 `REPO`를 실제 값으로 바꿉니다.

   ```sh
   git init -b main
   git add .
   git commit -m "Build MR library"
   git remote add origin https://github.com/OWNER/REPO.git
   git push -u origin main
   ```

2. Cloudflare의 **Workers & Pages**에서 무료 **Pages** 프로젝트를 만들고 GitHub 저장소를 연결합니다. 프로덕션 브랜치를 `main`으로 선택합니다. [Cloudflare Git 연결 가이드](https://developers.cloudflare.com/pages/get-started/git-integration/)
3. 프로젝트 루트는 저장소 루트, 빌드 명령은 `npm run build`, 출력 폴더는 `dist`로 지정합니다. Node.js 버전은 `.node-version`에서 지정합니다. 빌드 환경 변수에 Firebase 웹 설정값을 입력합니다. 선택 설정을 사용한다면 App Check 사이트 키도 입력합니다. 미리보기 브랜치에서 명단이 필요하면 별도 테스트 Firebase 프로젝트를 연결할 수 있습니다.
4. 배포한 `pages.dev` 주소를 열어 음원을 재생하고 참여자를 추가합니다. 같은 URL을 다른 브라우저에서 열어 실시간 반영을 확인합니다. 이후 프로덕션 브랜치에 Push하면 새 음원 목록으로 자동 배포됩니다.

## GitHub Pages 배포

1. GitHub 저장소의 **Settings → Pages → Build and deployment → Source**에서 **GitHub Actions**를 선택합니다. [GitHub Pages 배포 소스 설정](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-with-a-custom-github-actions-workflow)
2. **Settings → Secrets and variables → Actions → Variables**에서 로컬 `.env`의 `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`를 같은 이름의 저장소 변수로 등록합니다. App Check를 쓰면 `VITE_FIREBASE_APPCHECK_SITE_KEY`도 등록하고 GitHub Pages 도메인을 App Check에 사용하는 reCAPTCHA 키에 추가합니다.
3. `main`에 Push하면 [GitHub Actions 워크플로](./.github/workflows/deploy-pages.yml)가 `npm run build`를 실행하고 `dist`를 배포합니다. 이미 Push했다면 **Actions → Deploy to GitHub Pages → Run workflow**로 시작할 수 있습니다. **Actions**에서 배포 성공을 확인한 뒤 **Settings → Pages**에 표시된 주소를 엽니다.

## 음원과 곡 ID 관리

- **추가** `public/music` 바로 아래에 배포 권한을 확보한 MP3를 넣고 Push합니다. 확장자 대소문자를 모두 처리하며, 곡명은 기본적으로 확장자를 뺀 파일명입니다. 현재 선정에 필요한 음원만 둡니다. 지난 공연 MR과 고음질 원본은 별도로 Google Drive에 보관합니다.
- **크기 및 형식** MP3 한 개의 최대 크기는 25 MiB입니다. 초과하면 파일명과 사유를 출력하고 빌드를 중단합니다. MP3 이외의 파일은 목록과 배포에서 제외합니다. 특수문자가 들어간 파일도 재생할 수 있도록 배포용 URL에는 파일명에서 계산한 ASCII 이름을 사용합니다.
- **교체** 같은 파일명에 새 MP3를 쓰면 기본 곡 ID가 유지됩니다. 파일명을 바꾸려면 변경 전에 `npm run music:generate`를 실행하고 `.generated-public/music-manifest.json`에서 현재 `id`를 복사합니다. 새 파일명을 키로 메타데이터를 작성하고 기존 ID를 `id`에 그대로 지정합니다. 이미 수동 ID를 지정한 곡은 메타데이터 키를 새 파일명으로 옮기면 됩니다. 중복 ID는 빌드 오류입니다.
- **삭제** 음원 및 해당 파일의 메타데이터 항목을 제거하고 Push하면 다음 배포의 곡 목록에서 빠집니다. 같은 ID를 다시 사용하면 남아 있는 명단이 표시됩니다.
- **Git 용량** 삭제한 파일도 이전 커밋에 남아 저장소 용량을 계속 차지합니다. 압축한 현재 후보곡만 추가하고 Git LFS는 기본 구성에 포함하지 않습니다. 큰 파일을 기록에서 제거해야 한다면 백업 후 저장소 관리자와 이력 재작성 일정을 조율하세요.

곡명, 아티스트, 정렬값, ID를 바꾸려면 루트에 `music.metadata.json`을 만듭니다. 각 속성은 선택 사항입니다. ID에는 영문, 숫자, 밑줄, 하이픈을 쓸 수 있고 첫 글자는 영문이나 숫자여야 합니다. `order`는 작은 숫자부터 표시되며, 지정하지 않으면 파일명 순서의 0부터 시작하는 인덱스를 사용합니다.

```json
{
  "공연 MR (편집본).mp3": {
    "title": "공연 MR",
    "artist": "동아리 밴드",
    "order": -10,
    "id": "show-mr-01"
  }
}
```

## 참여자 명단 운영

각 `songs/{곡ID}` 문서는 `participants` 문자열 배열과 선택적 `updatedAt` 서버 타임스탬프로 구성됩니다. 백업할 때는 Firebase 콘솔의 Firestore **데이터** 탭에서 곡 ID와 `participants` 배열을 복사해 접근이 제한된 저장소에 보관합니다. 배열 항목은 원래 순서대로 기록합니다. 복구할 때는 복구 기간을 공지하고, 동시에 편집 중인 명단을 덮어쓰지 않도록 현재 버전도 보관합니다. 콘솔에서 같은 문서 ID에 `participants`를 배열로 만들거나 교체하고 요소 유형을 문자열로 입력합니다. `updatedAt`은 생략할 수 있습니다. 복구 후 두 브라우저에서 같은 결과가 보이는지 확인합니다.

지난 곡의 문서를 지우려면 먼저 백업하고 생성한 최신 `.generated-public/music-manifest.json`에 곡 ID가 없는지 확인합니다. Firebase 콘솔에서 관리자가 해당 문서만 삭제합니다. 목록 화면은 현재 음원 목록에 포함된 곡만 표시합니다.

로그인 없는 공개 공동 편집이므로 외부인도 명단을 읽고 수정할 수 있습니다. 요청을 남용하면 명단이 훼손되거나 무료 사용량이 소진될 수 있습니다. Security Rules는 `songs`에만 접근을 허용하고 문서 삭제를 막으며, 허용된 필드, 배열 형식, 원소 100개 이하, 정확히 같은 원소의 중복 여부, 타임스탬프를 검증합니다. 규칙은 배열 전체 원소의 문자열 타입, 앞뒤 공백, 문자열 길이, 유니코드 정규화 후 중복을 검증하지 않습니다. 앱에서는 이름을 정규화하고 검증한 뒤 트랜잭션과 배열 변환으로 수정합니다. 배포된 MP3의 URL은 저장소를 비공개로 설정해도 공개 접근이 가능합니다.

## 무료 한도

- Firestore Standard 무료 한도는 프로젝트에서 한 데이터베이스에 적용됩니다. 저장 공간 1 GiB, 하루 문서 읽기 50,000회, 쓰기 20,000회, 삭제 20,000회, 월간 아웃바운드 10 GiB입니다. 변경 알림을 받는 각 접속자와 트랜잭션의 문서 조회도 읽기 사용량에 포함됩니다. 한도에 도달하면 명단 요청이 실패할 수 있으며, 정적 목록과 재생은 Pages가 제공하는 범위에서 계속 사용할 수 있습니다. [Firestore 할당량](https://firebase.google.com/docs/firestore/quotas) · [Firestore 과금 기준](https://firebase.google.com/docs/firestore/pricing)
- Cloudflare Pages 무료 한도는 월 500회 빌드, 동시 빌드 1회, 사이트당 파일 20,000개, 파일당 25 MiB입니다. 빌드 한도를 넘으면 새 버전의 자동 배포가 지연되거나 실패할 수 있습니다. [Cloudflare Pages 제한](https://developers.cloudflare.com/pages/platform/limits/)

## [1.70.0] - 2026-12-31

### Features

- feat(embed): update embedded tools and charts with the 08 OLED palette and the P08 Hangul font
- feat(embed): let users retry failed tools and dismiss or reopen error messages
- feat(nginx): serve custom 404 and 5xx pages for browser and iframe navigations

## [1.69.0] - 2026-12-30

### Features

- feat(embed): sync console HUD/macOS theme, spectrum, scale, and self-hosted Seonology HUD typefaces across all 30 embedded tools via URL parameters and live `postMessage` handshake
- feat(embed): restyle Notes (full-height editor, system font, dark HUD surface) and all 29 other web tools without altering standalone board.seonology.com
- feat(mermaid): dynamically apply active HUD/macOS palette and SVG text labels in embed mode

## [1.68.0] - 2026-12-22

### Features

- feat(brand): apply the P05 brand kit to the favicon, home screen icon, and menu bar logo

## [1.67.0] - 2026-12-20

### Features

- feat(chat): connect Google Gemini Free, Anthropic Claude, and OpenAI official API models with provider grouping and per-model token pricing
- feat(api): verify native app bearer tokens for Traefik ForwardAuth (#2)

## [1.66.2] - 2026-12-15

### Bug Fixes

- fix(extension): show a button in the popup that requests the board.seonology.com site permission Chrome withheld after the update; bump the extension to 1.2.0

## [1.66.1] - 2026-12-15

### Bug Fixes

- fix(extension): move a saved clock.seonology.com API address to board.seonology.com so browser stats and bookmark sync stop failing on the clock client-certificate request; bump the extension to 1.1.0

## [1.66.0] - 2026-12-15

### Features

- feat: make the home IDE shortcuts editable in a new IDE tab next to Services and Bookmarks (stored server-side, add/edit/delete/reorder/reset)

## [1.65.1] - 2026-12-15

### Refactors

- refactor(v2): remove the clock style strip from the home screen; clock style is chosen in Settings › Time

## [1.65.0] - 2026-12-15

### Features

- feat(v2): set the Sonoma design as v2 and open it by default; keep the Split and Classic screens as v1
- feat(v2): map every live feature to v2 panel surfaces with back navigation, panel and full-screen modes
- feat(v2): move palette, background effects, time zone, language and color mode into a settings menu
- feat(v2): add live weather background effects
- feat: serve the dashboard at board.seonology.com; clock.seonology.com redirects to it

## [1.64.0] - 2026-12-06

### Features

- feat: replace direct Gemini chat client with internal LiteLLM API proxy

## [1.63.0] - 2026-11-15

### Features

- feat: apply seonology clock v2 bespoke brand assets

## [1.62.0] - 2026-11-15

### Features

- feat: apply seonology clock brand assets

## [1.61.1] - 2026-10-21

### Fixes

- fix: read JMA warnings from the r8 report list

## [1.61.0] - 2026-10-21

### Features

- feat: render a single web tool in embed mode

## [1.60.0] - 2026-09-08

### Features

- feat: rebuild briefing modal with tabs, source evidence, and font scaling
- feat: add morning briefing card, modal, and event stream

## [1.59.0] - 2026-09-08

### Features

- feat: open clipboard tool as a gallery with an add view for multiple pastes

## [1.58.0] - 2026-09-07

### Features

- feat: add clipboard image transfer tool

## [1.57.0] - 2026-08-27

### Features

- feat: connect AI chat to agent platform

### Documentation

- docs: define AI chat agent integration
- docs: plan AI chat agent integration

## [1.56.4] - 2026-08-24

### Fixes

- fix: eliminate modal compositor flicker

## [1.56.3] - 2026-08-24

### Fixes

- fix: restore launcher before dashboard

## [1.56.2] - 2026-08-24

### Fixes

- fix: stabilize modal rendering during pointer movement

### Documentation

- docs: define modal compositing stability

## [1.56.1] - 2026-08-24

### Fixes

- fix: stabilize tool modal navigation

## [1.56.0] - 2026-08-24

### Features

- feat: add honest loading progress surfaces

## [1.55.0] - 2026-08-24

### Features

- feat: restore dashboard feature parity and cloud access

### Documentation

- docs: define feature parity correction design
- docs: plan feature parity correction

## [1.54.0] - 2026-08-24

### Features

- feat: enlarge modal workspace and add restrained motion

### Documentation

- docs: define modal workspace and motion design

## [1.53.0] - 2026-08-24

### Features

- feat: add responsive dual-layout dashboard

## [1.52.0] - 2026-08-18

### Features

- feat: add native release planner and publisher

### Fixes

- fix: address API security review findings
- fix: address tool launcher review findings
- fix: align upload proxy limits
- fix: build extension before popup e2e
- fix: clean aborted upload spools
- fix: encrypt token migration backups
- fix: enforce non-root runtime security
- fix: harden API state and credentials
- fix: harden native release publishing
- fix: patch rendered content dependencies
- fix: preserve API data and upload compatibility
- fix: preserve plaintext token rollback
- fix: remove untrusted link targets
- fix: require cloud token encryption key in reference manifest
- fix: restore mobile tool launcher access
- fix: seal release artifact provenance
- fix: secure rendered tool content
- fix: ship token recovery cli
- fix: smoke test extension popup runtime
- fix: stabilize extension lazy tools
- fix: target api process in container smoke
- fix: validate storage operations and uploads
- fix: validate tool registry surfaces
- fix: verify native release recovery

### Chores

- chore: complete modernization integration
- chore: enforce release quality gates
- chore: ignore local worktrees
- chore: modernize runtime and operations
- chore: patch development dependency audit

### Refactors

- refactor: centralize web tool dialogs

### Documentation

- docs: align upload boundary contract
- docs: correct container smoke command
- docs: define project modernization plan

## [1.51.1](https://github.com/seonNoh/k3s-managed-seonology-clock-page/compare/v1.51.0...v1.51.1) (2026-08-18)


### Bug Fixes

* keep modal backdrops stable on open ([92b0afa](https://github.com/seonNoh/k3s-managed-seonology-clock-page/commit/92b0afadc1deafc1030ded4cbf3ba00c45be9092))

# [1.51.0](https://github.com/seonNoh/k3s-managed-seonology-clock-page/compare/v1.50.3...v1.51.0) (2026-08-03)


### Features

* replace Tailscale API token with OAuth client auth ([62bc40c](https://github.com/seonNoh/k3s-managed-seonology-clock-page/commit/62bc40c889ed6bbe83bc40ed0667898e62265dd1))

## [1.50.3](https://github.com/seonNoh/k3s-managed-seonology-clock-page/compare/v1.50.2...v1.50.3) (2026-07-13)


### Bug Fixes

* prevent password generator hang from infinite position-assignment loop ([fe2b74e](https://github.com/seonNoh/k3s-managed-seonology-clock-page/commit/fe2b74e07365ecca0421d6d4d14b8ae032ce596a))

## [1.50.2](https://github.com/seonNoh/k3s-managed-seonology-clock-page/compare/v1.50.1...v1.50.2) (2026-07-13)


### Bug Fixes

* **infra:** show loading spinner on infra dashboard ([4cba59e](https://github.com/seonNoh/k3s-managed-seonology-clock-page/commit/4cba59e3361574567329ef6cdec9aa261156e7d7))

## [1.50.1](https://github.com/seonNoh/k3s-managed-seonology-clock-page/compare/v1.50.0...v1.50.1) (2026-06-15)


### Bug Fixes

* resolve JMA office by nearest coordinates for split prefectures ([ea677c1](https://github.com/seonNoh/k3s-managed-seonology-clock-page/commit/ea677c1843a7135d4c87575645b37efdf093467e))

# [1.50.0](https://github.com/seonNoh/k3s-managed-seonology-clock-page/compare/v1.49.1...v1.50.0) (2026-06-15)


### Features

* Japan weather upgrade with JMA + Open-Meteo hybrid (forecast/warning SSE) ([677080a](https://github.com/seonNoh/k3s-managed-seonology-clock-page/commit/677080ad9794fcaec50ef30dae3d69c3e51cffc7))

## [1.49.1](https://github.com/seonNoh/k3s-managed-seonology-clock-page/compare/v1.49.0...v1.49.1) (2026-06-15)


### Bug Fixes

* harden tailscale request with IPv4, timeout and error-code logging ([23ff411](https://github.com/seonNoh/k3s-managed-seonology-clock-page/commit/23ff411d01f4d8a0acabd212456d70d473460dfd))

# [1.49.0](https://github.com/seonNoh/k3s-managed-seonology-clock-page/compare/v1.48.0...v1.49.0) (2026-06-15)


### Features

* full-screen Infra/Repos/NAS/Drive panels with larger fonts ([2375b85](https://github.com/seonNoh/k3s-managed-seonology-clock-page/commit/2375b85f2114665024d258bc750f5ea249cb7f18))

# [1.48.0](https://github.com/seonNoh/k3s-managed-seonology-clock-page/compare/v1.47.0...v1.48.0) (2026-06-15)


### Features

* studio icon library, separate cursor effects, larger tool fonts ([7f41873](https://github.com/seonNoh/k3s-managed-seonology-clock-page/commit/7f41873846db85e790297abac4221606bcd0f6b8))

# [1.47.0](https://github.com/seonNoh/k3s-managed-seonology-clock-page/compare/v1.46.0...v1.47.0) (2026-06-15)


### Features

* make Tools panels open near-full-screen ([65cce05](https://github.com/seonNoh/k3s-managed-seonology-clock-page/commit/65cce05a43be1459425cbdd3e82a9138b799297d))

# [1.46.0](https://github.com/seonNoh/k3s-managed-seonology-clock-page/compare/v1.45.1...v1.46.0) (2026-06-15)


### Features

* redesign Tools menu as searchable full-screen modal ([efa8567](https://github.com/seonNoh/k3s-managed-seonology-clock-page/commit/efa85679e87a8e794a65d49863ce54854201931f))

## [1.45.1](https://github.com/seonNoh/k3s-managed-seonology-clock-page/compare/v1.45.0...v1.45.1) (2026-06-15)


### Bug Fixes

* replace OS-dependent emoji and glyphs with vector icons for cross-browser parity ([a7e4e36](https://github.com/seonNoh/k3s-managed-seonology-clock-page/commit/a7e4e36a92cd74e80787e6b9ef1cf870015563a2))

# [1.45.0](https://github.com/seonNoh/k3s-managed-seonology-clock-page/compare/v1.44.0...v1.45.0) (2026-06-13)


### Features

* add GitHub topic-based repository catalog with SSE auto-refresh ([f3a56f3](https://github.com/seonNoh/k3s-managed-seonology-clock-page/commit/f3a56f36dc64090972526dfbba7e050a5a30919c))

# [1.44.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.43.0...v1.44.0) (2026-05-23)


### Features

* **observability:** enable OTel auto-instrumentation ([3f83dfc](https://github.com/seonNoh/seonology-clock-page/commit/3f83dfc1aaf63974d3b30a47ce112b323ecff780))

# [1.43.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.42.2...v1.43.0) (2026-04-28)


### Features

* **notes:** show note title and last updated time ([974c242](https://github.com/seonNoh/seonology-clock-page/commit/974c242d2a7cd77a1131b03e37264fecee91d1b4))

## [1.42.2](https://github.com/seonNoh/seonology-clock-page/compare/v1.42.1...v1.42.2) (2026-04-26)


### Bug Fixes

* reposition glow/effect picker dropdown to prevent overlap ([0d0213c](https://github.com/seonNoh/seonology-clock-page/commit/0d0213cb1c4ed8716c1f9e5629da7ccf66706277))

## [1.42.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.42.0...v1.42.1) (2026-04-26)


### Bug Fixes

* adjust clock vertical position to prevent overlap with top panel ([2402a7a](https://github.com/seonNoh/seonology-clock-page/commit/2402a7a06ffc41159c1e98e3fd9d3d75ac24ec45))

# [1.42.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.41.0...v1.42.0) (2026-04-26)


### Features

* increase orbit clock size and text readability ([a4f5119](https://github.com/seonNoh/seonology-clock-page/commit/a4f5119b28512150fe47b8bfec064db76f3f4246))

# [1.41.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.40.1...v1.41.0) (2026-04-26)


### Features

* add upload/download to Google Drive and OneDrive browsers ([487b498](https://github.com/seonNoh/seonology-clock-page/commit/487b49885f7f47a330e95716656fcbb4f13cd089))

## [1.40.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.40.0...v1.40.1) (2026-04-26)


### Bug Fixes

* copy all API files in Dockerfile and add .dockerignore ([c601f3d](https://github.com/seonNoh/seonology-clock-page/commit/c601f3d7be7fcd887677fe7aa6f542de08f883a8))

# [1.40.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.39.0...v1.40.0) (2026-04-26)


### Features

* add Google Drive and OneDrive file browsers ([65cdccc](https://github.com/seonNoh/seonology-clock-page/commit/65cdccc76ab81e5576e1e48151abb05753587bfe))

# [1.39.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.38.0...v1.39.0) (2026-04-26)


### Features

* support 10GB file upload/download via streaming ([20409ea](https://github.com/seonNoh/seonology-clock-page/commit/20409ea0a8e22495efe86e893a4d36852302cbac))

# [1.38.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.37.2...v1.38.0) (2026-04-26)


### Features

* add NAS File Browser with full CRUD operations ([be81b60](https://github.com/seonNoh/seonology-clock-page/commit/be81b609f0e8502982aec6d8c3f05039625f7666))

## [1.37.2](https://github.com/seonNoh/seonology-clock-page/compare/v1.37.1...v1.37.2) (2026-04-26)


### Bug Fixes

* fix NAS API stale session and add timeout/error logging ([f3f852e](https://github.com/seonNoh/seonology-clock-page/commit/f3f852e43f121cd362e85f3081b887642ddb40a3))

## [1.37.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.37.0...v1.37.1) (2026-04-26)


### Bug Fixes

* add metrics.k8s.io and nodes API permissions to ClusterRole ([724425c](https://github.com/seonNoh/seonology-clock-page/commit/724425c5b22eef3b2cd6cf919fc6e4db6e1518b3))

# [1.37.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.36.4...v1.37.0) (2026-04-26)


### Features

* improve Infrastructure Dashboard - all 3 issues fixed ([8bb0411](https://github.com/seonNoh/seonology-clock-page/commit/8bb04117bb59bec76b300ae1f5eaec4032f3c172))

## [1.36.4](https://github.com/seonNoh/seonology-clock-page/compare/v1.36.3...v1.36.4) (2026-04-26)


### Bug Fixes

* schedule clock-page pod on lightsail nodes for external API access ([d64e7dd](https://github.com/seonNoh/seonology-clock-page/commit/d64e7dda02ecdb18c1843bfd9e0c1f1db710d3d4))

## [1.36.3](https://github.com/seonNoh/seonology-clock-page/compare/v1.36.2...v1.36.3) (2026-04-26)


### Bug Fixes

* rewrite Tailscale API call with direct https.request for better error handling ([048722a](https://github.com/seonNoh/seonology-clock-page/commit/048722a6e107cd91fa9656252cf897f62f354971))

## [1.36.2](https://github.com/seonNoh/seonology-clock-page/compare/v1.36.1...v1.36.2) (2026-04-26)


### Bug Fixes

* improve infra API error handling and Tailscale response parsing ([f80a22b](https://github.com/seonNoh/seonology-clock-page/commit/f80a22b059376eaa3680e3c123eb9d1cc91a2910))

## [1.36.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.36.0...v1.36.1) (2026-04-26)


### Bug Fixes

* fix infra API fetchJSON response handling and Grafana HTTP proxy ([987223d](https://github.com/seonNoh/seonology-clock-page/commit/987223dabdd1dbdcf96ce0ebfc6b05f531bac7cb))

# [1.36.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.35.0...v1.36.0) (2026-04-26)


### Features

* add Infrastructure Dashboard (k3s, Tailscale, Synology NAS) ([f29a2a8](https://github.com/seonNoh/seonology-clock-page/commit/f29a2a83e0ca40764c9d294a1f242284288c9c9e))

# [1.35.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.34.0...v1.35.0) (2026-04-25)


### Features

* add collapsible toggle for app icon grid ([b6ad447](https://github.com/seonNoh/seonology-clock-page/commit/b6ad447c7c0673ae926f8c8e072c32a0727c9774))

# [1.34.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.33.0...v1.34.0) (2026-04-25)


### Features

* add macOS Dock-style magnification effect to app icon grid ([685fef2](https://github.com/seonNoh/seonology-clock-page/commit/685fef274391bc000467c7f8a9fa1abeb48bb91a))

# [1.33.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.32.0...v1.33.0) (2026-04-25)


### Features

* upgrade Markdown Preview to full editor ([ddc419d](https://github.com/seonNoh/seonology-clock-page/commit/ddc419d4354d5daa5578110fc16cfcf981ad8e32))

# [1.32.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.31.0...v1.32.0) (2026-04-25)


### Features

* add DNS Lookup tool ([729539b](https://github.com/seonNoh/seonology-clock-page/commit/729539bc35cd82c4ec114202dcc19f769290aa7b))
* add Epoch/Timestamp Converter tool ([875343e](https://github.com/seonNoh/seonology-clock-page/commit/875343e153d8ee7fa5f6ed8d9cd1e42b35340c45))
* add Mermaid Editor tool ([f6390b4](https://github.com/seonNoh/seonology-clock-page/commit/f6390b4ed286c3b666dcf0a6d0d95a51a1557893))
* add Regex Tester tool ([8003f86](https://github.com/seonNoh/seonology-clock-page/commit/8003f864a080f0dd17547492d7976a7f4552a2a6))
* add Text Counter tool ([35fd1c5](https://github.com/seonNoh/seonology-clock-page/commit/35fd1c52f7cd6aef5de6a1a3e4dc797d0426a51b))

# [1.31.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.30.1...v1.31.0) (2026-04-25)


### Features

* add YouTube web link and local app shortcuts row ([5ecc617](https://github.com/seonNoh/seonology-clock-page/commit/5ecc6179c4d213dc98a4787bf7393a4af1d9dcc6))

## [1.30.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.30.0...v1.30.1) (2026-03-14)


### Bug Fixes

* 탑시트 버튼 스타일 통일 + 태블릿(769~1024px) 레이아웃 추가 ([2caa47c](https://github.com/seonNoh/seonology-clock-page/commit/2caa47c653492412fe21054faa4292f68ba03918))

# [1.30.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.29.0...v1.30.0) (2026-03-14)


### Features

* 모바일 UX 개선 - 눈효과 비활성, 탑시트 버튼화, orbit 시계 확대 ([8734ff4](https://github.com/seonNoh/seonology-clock-page/commit/8734ff46fd376de798a95e1b3433c4310248ede5))

# [1.29.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.28.0...v1.29.0) (2026-03-14)


### Features

* 모바일 UX 개선 - 바로가기 링크, 터치 이벤트 수정, 스와이프 영역 확대 ([3d94e08](https://github.com/seonNoh/seonology-clock-page/commit/3d94e08ca159da3f82bd8f64ebe6b725330cfec5))

# [1.28.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.27.0...v1.28.0) (2026-03-12)


### Features

* 모바일 탑시트(날씨/환율/검색) + 시계 테마 버튼 수정 ([3c922a6](https://github.com/seonNoh/seonology-clock-page/commit/3c922a6d1a3a45e4a1a67675c52aad114a796429))

# [1.27.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.26.0...v1.27.0) (2026-03-12)


### Features

* 모바일 최적화 - 스와이프 서랍 UI + 불투명 패널 ([ef29c90](https://github.com/seonNoh/seonology-clock-page/commit/ef29c900df018c9f1c1c9e88d6fc88fa255e3170))

# [1.26.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.25.1...v1.26.0) (2026-03-10)


### Features

* 인터넷 속도 측정 기능 추가 (SpeedTest)\n\n- Cloudflare CDN 기반 속도 측정 (16 병렬 스트림, ramp-up 제외)\n- 반원 게이지 + 실시간 속도 표시\n- 상세 정보: 속도 그래프, Peak/Min, Loaded/Unloaded Latency, IP, 전송량\n- 시계 아래 미니 위젯 배치, ESC 닫기 지원" ([77cfefc](https://github.com/seonNoh/seonology-clock-page/commit/77cfefc42b78bd24da02fc5ffe78252d09b6c714))

## [1.25.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.25.0...v1.25.1) (2026-03-04)


### Bug Fixes

* [#24](https://github.com/seonNoh/seonology-clock-page/issues/24) 앱 아이콘 그리드 오른쪽 중앙 재배치 ([842d570](https://github.com/seonNoh/seonology-clock-page/commit/842d57000451049b6e95f7f452f50e92f27a5ef8))

# [1.25.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.24.1...v1.25.0) (2026-03-04)


### Features

* [#22](https://github.com/seonNoh/seonology-clock-page/issues/22) 삿포로 문화·전시·라이프스타일 이벤트 + [#23](https://github.com/seonNoh/seonology-clock-page/issues/23) 웹 스크래핑 자동 갱신 시스템 ([38e3bd4](https://github.com/seonNoh/seonology-clock-page/commit/38e3bd4c592c3b4600fad8b0a5b95f56cc270cc2)), closes [#10B981](https://github.com/seonNoh/seonology-clock-page/issues/10B981)

## [1.24.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.24.0...v1.24.1) (2026-03-04)


### Bug Fixes

* resolve Orbit hour pulse cleanup bug causing label display issues at the top of hour ([8ade1f2](https://github.com/seonNoh/seonology-clock-page/commit/8ade1f2777b7a5f93f7f0ea86b7d0af14e148fe7))

# [1.24.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.23.0...v1.24.0) (2026-03-03)


### Features

* enhance Orbit clock with 8-phase time-of-day color gradient and smooth interpolation ([b086c05](https://github.com/seonNoh/seonology-clock-page/commit/b086c05705873440c9452287ad637d86c827994e))

# [1.23.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.22.0...v1.23.0) (2026-03-03)


### Features

* add bookmark inline edit for name, URL, color, and quick link ([7a8df02](https://github.com/seonNoh/seonology-clock-page/commit/7a8df02e111b8dab1596ffa83b76f7673d82f1f7))

# [1.22.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.21.0...v1.22.0) (2026-03-02)


### Features

* Enhance Orbit clock with bold digits, AM/PM colors, and hourly pulse effect ([2585723](https://github.com/seonNoh/seonology-clock-page/commit/25857232aa19249ee83789b1585300dba3e86b67))

# [1.21.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.20.0...v1.21.0) (2026-03-02)


### Features

* Add Claude & Gemini external link buttons to AI Chat modal ([1a66b62](https://github.com/seonNoh/seonology-clock-page/commit/1a66b62f59b63d4bcaa74e34939b5b023c1ee2d7))

# [1.20.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.19.1...v1.20.0) (2026-03-02)


### Features

* expand AI model list with descriptions and usage display ([9588434](https://github.com/seonNoh/seonology-clock-page/commit/9588434cd52a0c8ca00dc4c8a168bf43cd52f84f))

## [1.19.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.19.0...v1.19.1) (2026-03-02)


### Bug Fixes

* remove secret.yaml from ArgoCD management ([cf065fd](https://github.com/seonNoh/seonology-clock-page/commit/cf065fd4f590c64e7be2bae5cadc49d9844aa12c))

# [1.19.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.18.1...v1.19.0) (2026-03-02)


### Features

* add AI Chat feature with GitHub Models & Gemini ([be6a9be](https://github.com/seonNoh/seonology-clock-page/commit/be6a9bef7af3884036d89133bd47904216fe9acb))

## [1.18.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.18.0...v1.18.1) (2026-03-01)


### Bug Fixes

* BrowserStats 위젯 위치를 우측 상단으로 변경 ([c674d1d](https://github.com/seonNoh/seonology-clock-page/commit/c674d1da287979c84974e7881397cd239e3fc8a2))

# [1.18.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.17.0...v1.18.0) (2026-03-01)


### Features

* 브라우저 탭 목록 UI + 탭 전환 기능 ([c74b6ed](https://github.com/seonNoh/seonology-clock-page/commit/c74b6ed648797119dfa5cd89705f9311dca115c4))

# [1.17.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.16.2...v1.17.0) (2026-03-01)


### Features

* 브라우저 탭/메모리 상태 위젯 추가 ([9df626f](https://github.com/seonNoh/seonology-clock-page/commit/9df626fcacb85bf851357929a4c6a177f02b65dd))

## [1.16.2](https://github.com/seonNoh/seonology-clock-page/compare/v1.16.1...v1.16.2) (2026-03-01)


### Bug Fixes

* Chrome 북마크 동기화 중복 생성 버그 수정 ([448947a](https://github.com/seonNoh/seonology-clock-page/commit/448947a81db5b149c6490da826534bd5d42d871e))

## [1.16.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.16.0...v1.16.1) (2026-03-01)


### Bug Fixes

* Chrome 북마크 동기화 하위 폴더 재귀 탐색 지원 ([09ea454](https://github.com/seonNoh/seonology-clock-page/commit/09ea4546f484f033a4fe1a197618ccead528fe9d))

# [1.16.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.15.1...v1.16.0) (2026-03-01)


### Features

* Chrome 즐겨찾기 동기화 확장 프로그램 추가 ([6a5dba3](https://github.com/seonNoh/seonology-clock-page/commit/6a5dba34721a39761e151cf8ec49263096ee2717))

## [1.15.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.15.0...v1.15.1) (2026-03-01)


### Bug Fixes

* Quick Links 패널 열 때 날씨바/푸터 겹침 수정 ([e8b1fd6](https://github.com/seonNoh/seonology-clock-page/commit/e8b1fd61a7d938e84f3df2a77c91e412dc9f9b1c))

# [1.15.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.14.1...v1.15.0) (2026-03-01)


### Features

* Quick Links 사이드 패널 추가 (왼쪽 push 슬라이드) ([89c6ff8](https://github.com/seonNoh/seonology-clock-page/commit/89c6ff8bde413a8dafeb1e98ab9a49aa21f93bcc))

## [1.14.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.14.0...v1.14.1) (2026-03-01)


### Bug Fixes

* Google suggest API 응답 인코딩 수정 (EUC-KR → UTF-8) ([c86ce47](https://github.com/seonNoh/seonology-clock-page/commit/c86ce47a57fce96ec3ce6c571cb6789fd19e9722))

# [1.14.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.13.0...v1.14.0) (2026-03-01)


### Features

* mTLS + OIDC 하이브리드 인증 전환 ([2db85ef](https://github.com/seonNoh/seonology-clock-page/commit/2db85efba02ab916de7a2be2e8b9a6fdd0f31d7a))

# [1.13.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.12.2...v1.13.0) (2026-03-01)


### Features

* add mTLS client certificate authentication ([7eed650](https://github.com/seonNoh/seonology-clock-page/commit/7eed650f8208cc9a62fe810ccf7a5b09476b8ff4))

## [1.12.2](https://github.com/seonNoh/seonology-clock-page/compare/v1.12.1...v1.12.2) (2026-03-01)


### Bug Fixes

* Google suggest encoding & suggestions dropdown direction ([db19a27](https://github.com/seonNoh/seonology-clock-page/commit/db19a27d37ed9606eacddcc84994c226cd755692))

## [1.12.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.12.0...v1.12.1) (2026-03-01)


### Bug Fixes

* stack bottom-right buttons vertically to prevent overlap ([ffb0ff3](https://github.com/seonNoh/seonology-clock-page/commit/ffb0ff364280ff31bc022a03d689a71c000311e8))

# [1.12.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.11.0...v1.12.0) (2026-03-01)


### Features

* add trackpad/touch swipe navigation to Notes panel ([819430d](https://github.com/seonNoh/seonology-clock-page/commit/819430d15b3e956e6c238d2ba426772d04649b56))

# [1.11.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.10.0...v1.11.0) (2026-03-01)


### Features

* add Google autocomplete suggestions to search bar ([bcfcaa9](https://github.com/seonNoh/seonology-clock-page/commit/bcfcaa90d41a1dfff7065fcc729e14f0322328f5))

# [1.10.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.9.1...v1.10.0) (2026-03-01)


### Features

* add Unclutter-style Notes panel with PVC persistence ([b0ff45f](https://github.com/seonNoh/seonology-clock-page/commit/b0ff45f8dd24e1d96a43240217f8db7978c859a4))

## [1.9.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.9.0...v1.9.1) (2026-03-01)


### Bug Fixes

* show holiday names on calendar dates & fix Korean flag SVG ([3368fa2](https://github.com/seonNoh/seonology-clock-page/commit/3368fa2806c209c268022d8e43753109db290fe1))

# [1.9.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.8.0...v1.9.0) (2026-03-01)


### Features

* persist todos via server API with PVC storage ([f523ffd](https://github.com/seonNoh/seonology-clock-page/commit/f523ffd86d91378f8f873f18f97232c59e706558))

# [1.8.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.7.0...v1.8.0) (2026-03-01)


### Features

* show holidays on calendar dates with SVG flags ([261dc8a](https://github.com/seonNoh/seonology-clock-page/commit/261dc8a9fc529918083570fe68db67e66f813778))

# [1.7.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.6.0...v1.7.0) (2026-03-01)


### Features

* add Google search bar & random bookmark colors ([2e36951](https://github.com/seonNoh/seonology-clock-page/commit/2e369515a5dcf13612a95b626646a3ae4913319b))

# [1.6.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.5.0...v1.6.0) (2026-03-01)


### Features

* add bookmarks feature with PVC persistence (v1.5.0) ([a52315a](https://github.com/seonNoh/seonology-clock-page/commit/a52315a66b1c159f99967c81b78b6e7a926e3aa5))

# [1.5.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.4.1...v1.5.0) (2026-03-01)


### Features

* add cursor canvas animations, enhance SEONOLOGY title & fix theme toggle hover\n\n- 12가지 캔버스 기반 커서 애니메이션 효과 추가 (trail, comet, particles, ripple, fireflies, bubbles, stardust, snow, magnetic, constellation, wave, spotlight)\n- CursorCanvas.jsx 컴포넌트 신규 생성 (memo + requestAnimationFrame 기반)\n- 기존 글로우 색상 13종과 독립적으로 조합 가능한 2버튼 피커 UI 구현\n- SEONOLOGY 버튼을 브랜드 타이틀 스타일로 개선 (hover 시 accent dot, 언더라인 애니메이션, Services 라벨 슬라이드업)\n- 시계 테마 토글 버튼 hover 영역 수정 (padding 확장으로 모든 테마에서 접근 가능)\n- Word Clock/LED 테마의 개별 패딩 해킹 제거, 공통 .clock 패딩 체계로 통합\n- FlipClock 버그 수정, 폰트 Inter/Noto Sans KR/JP 적용, LED 6색상+5형태 등 이전 작업 포함" ([a579c87](https://github.com/seonNoh/seonology-clock-page/commit/a579c872d031ce232a3d886d4ab44844b1df9f7c))

## [1.4.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.4.0...v1.4.1) (2026-02-28)


### Bug Fixes

* add git pull step after semantic release to fetch VERSION file ([78c8251](https://github.com/seonNoh/seonology-clock-page/commit/78c8251af21cbc34764921a8cdb6e1a40f3ec5f0))

# [1.4.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.3.2...v1.4.0) (2026-02-28)


### Features

* add clock theme switcher with digital, analog, and flip styles ([3e3973b](https://github.com/seonNoh/seonology-clock-page/commit/3e3973b628936ec436bee2d99bf61d8cff6b4037))

## [1.3.2](https://github.com/seonNoh/seonology-clock-page/compare/v1.3.1...v1.3.2) (2026-02-28)


### Bug Fixes

* correct nginx configuration file structure ([c842e22](https://github.com/seonNoh/seonology-clock-page/commit/c842e222883c596d2079e20ccbb23a2b2ab737f0))

## [1.3.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.3.0...v1.3.1) (2026-02-28)


### Bug Fixes

* remove server block wrapper from nginx.conf ([ea55c79](https://github.com/seonNoh/seonology-clock-page/commit/ea55c7954e3a4fa4677c9fd262312ad1cf215a1a))

# [1.3.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.2.0...v1.3.0) (2026-02-28)


### Bug Fixes

* adjust bottom elements position to avoid footer overlap ([286c6a8](https://github.com/seonNoh/seonology-clock-page/commit/286c6a8b04dba83a9a7e3dcd96af30ddb669ad1a))


### Features

* add icons for all services ([c91e815](https://github.com/seonNoh/seonology-clock-page/commit/c91e81573183a7738cc4934f7bc7ffd41b9e4c11))
* add k8s API integration and nginx proxy for production ([3e84d24](https://github.com/seonNoh/seonology-clock-page/commit/3e84d24fbf6b183bcc88b68da40e975168122382))
* add SEONOLOGY button with dynamic service loading from k8s ([14e3cf8](https://github.com/seonNoh/seonology-clock-page/commit/14e3cf8ec22f5d31bcd423505d7725642c73d628))
* replace text-based icons with service-specific SVG icons ([0a781d6](https://github.com/seonNoh/seonology-clock-page/commit/0a781d6fdee1d9d1e324137513296029f100e289))
* separate SEONOLOGY button into dedicated top-left area ([10f2455](https://github.com/seonNoh/seonology-clock-page/commit/10f2455cdebda029e43ceccfa1e2f486af931d94))

# [1.2.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.1.0...v1.2.0) (2026-02-28)


### Bug Fixes

* resolve infinite refresh issue in WeatherWidget ([ab7919e](https://github.com/seonNoh/seonology-clock-page/commit/ab7919eeea8310b002796a085b57dd3b30af7c39))


### Features

* add footer with author info and version ([2bd629c](https://github.com/seonNoh/seonology-clock-page/commit/2bd629c690c36fd04507c6e9e9354c1446c9a525))
* change exchange rate API to real-time Manana API ([9809d3d](https://github.com/seonNoh/seonology-clock-page/commit/9809d3d25a889d10f973b3f91fd085ca841fdee5))


### Performance Improvements

* change weather API refresh interval to 15 minutes ([3d6dfec](https://github.com/seonNoh/seonology-clock-page/commit/3d6dfece495b54990276c673877f2efd54249b19))

# [1.1.0](https://github.com/seonNoh/seonology-clock-page/compare/v1.0.4...v1.1.0) (2026-01-31)


### Features

* add auto-refresh for weather and exchange rate widgets ([3cfdd95](https://github.com/seonNoh/seonology-clock-page/commit/3cfdd95dbfcd2d3d0e2974a5f4c4ab3b0b1bea38))

## [1.0.4](https://github.com/seonNoh/seonology-clock-page/compare/v1.0.3...v1.0.4) (2026-01-25)


### Bug Fixes

* use cert-manager for TLS certificate instead of Traefik certResolver ([a1368d1](https://github.com/seonNoh/seonology-clock-page/commit/a1368d1c1575e8510da8cd77b1f3f6a85bd1d807))

## [1.0.3](https://github.com/seonNoh/seonology-clock-page/compare/v1.0.2...v1.0.3) (2026-01-25)


### Bug Fixes

* convert repository owner to lowercase for docker tag ([1a31b16](https://github.com/seonNoh/seonology-clock-page/commit/1a31b16ec5e69cd61ac651841427198d00ff370b))

## [1.0.2](https://github.com/seonNoh/seonology-clock-page/compare/v1.0.1...v1.0.2) (2026-01-25)


### Bug Fixes

* use lowercase repository owner for docker image tag ([cc2a0f7](https://github.com/seonNoh/seonology-clock-page/commit/cc2a0f79e3f5cd9d361cbc227e914e37a94ac2ed))

## [1.0.1](https://github.com/seonNoh/seonology-clock-page/compare/v1.0.0...v1.0.1) (2026-01-25)


### Bug Fixes

* disable github plugin comments to avoid permission issues ([fd9e34d](https://github.com/seonNoh/seonology-clock-page/commit/fd9e34dc64f0334e463df3b09978055b478ca4be))

# 1.0.0 (2026-01-25)


### Features

* initial clock page setup with k8s deployment ([f268ae3](https://github.com/seonNoh/seonology-clock-page/commit/f268ae3904821b90107e5ee8c28312cac70fc08a))

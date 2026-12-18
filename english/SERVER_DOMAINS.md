# Duolingo server/domain map (evidence)

Evidence date: 2026-12-18 (deep search + APK string extraction).

## Sources
- **APK static extraction** from `apk-assets/source/base.apk` (com.duolingo 6.106.5, SHA-256 in `AI_HANDOFF.md`). Extracted with local Python regex scan for `*.duolingo.com|*.duolingo.cn` and Duolingo-related URLs.
- **Web research (public):**
  - AppXray case study: https://appxray.blackorange.org/case/duolingo.html (Duolingo v6.79.5 teardown; lists production/staging endpoints)
  - Data-Dive reverse-engineering article: https://data-dive.com/duobot-automating-duolingo-by-reverse-engineering-android-app
  - DEV/AppXray summary: https://dev.to/orange_black_1c98182920bb/how-does-duolingo-monetize-i-decompiled-the-android-app-v6795-5bmn
  - Duolingo public config endpoint observed: `https://www.duolingo.com/2017-06-30/config` (returns course language map; HTTP 200)
  - Duolingo public version info observed: `https://www.duolingo.com/api/1/version_info` (HTTP 200)

## Domains found in APK (duolingo.com / duolingo.cn)

| Domain | APK hits (rough) | Notes / evidence |
|---|---:|---|
| www.duolingo.com | 430 | Web/terms/privacy/links; public config/version endpoints also live on www |
| www.duolingo.cn | 439 | China web/terms/privacy |
| android-api.duolingo.com | 2 | Primary Android API (AppXray/web research corroborates) |
| android-api-cf.duolingo.com | 1 | Cloudflare-fronted API variant (AppXray corroborates) |
| android-api.duolingo.cn | 2 | China API |
| android-api-stage.duolingo.com | 1 | Staging API present in production build (AppXray/DEV corroborate) |
| goals-api.duolingo.com | 1 | Goals/streak service (AppXray corroborates) |
| goals-api.duolingo.cn | 1 | China goals API |
| goals-api-stage.duolingo.com | 1 | Staging |
| goals-api-stage-2.duolingo.com | 1 | Staging |
| goals-api-stage-3.duolingo.com | 1 | Staging |
| infra-edge-gateway-stage-cf.duolingo.com | 1 | Staging edge gateway (AppXray/DEV corroborate) |
| drive-thru.duolingo.com | 2 | Feature flag/config delivery (AppXray corroborates) |
| diagnostics.duolingo.com | 1 | Diagnostics (`/user-summary/` URL seen) |
| birdseye.duolingo.com | 1 | Internal/analytics tooling (AppXray corroborates) |
| zombie.duolingo.com / Zzombie/ezombie | 3 | Internal codename endpoint (AppXray corroborates) |
| simg-ssl.duolingo.com | 18 | Avatars/images/Lottie/promo assets |
| simg-ssl.duolingo.cn | 1 | CN assets |
| stories.duolingo.com | 3 | Stories |
| stories-cdn.duolingo.com | 1 | Stories CDN |
| stories-static.duolingo.cn | 1 | CN stories static |
| schools.duolingo.com | 3 | Duolingo for Schools (`/api/1`, `/api/2` seen in web research) |
| englishtest.duolingo.com | 4 | DET integration |
| store.duolingo.com | 2 | Merch store |
| math-cdn.duolingo.com | 14 | Math/visual assets |
| localization-duostrings.duolingo.com | 2 | Localized strings |
| localization-duostrings.duolingo.cn | 1 | CN localized strings |
| tts-data.duolingo.com | 1 | TTS data (AppXray corroborates) |
| tts-static.duolingo.cn | 1 | CN TTS static |
| invite.duolingo.com | 8 | Invite/chess-match/daily-chess-puzzle links |
| duolingo-maker-prod.duolingo.com | 4 | Maker/animation/Lottie asset source |
| duolingo-sentry.sentry.io | 1 | Dedicated Sentry tenant (URL in APK) |
| public-static.duolingo.com | 1 | Static/public assets |
| cdn.duolingo.com | 1 | CDN |
| metrics.duolingo.com | 1 | Metrics |
| jeeves.duolingo.com | 1 | Internal/service |
| retool.duolingo.com | 1 | Internal tooling |
| blast.duolingo.com | 1 | Internal/service |
| careers.duolingo.com | 1 | Careers link |
| support.duolingo.com | 34 | Support links |
| phone-verify.duolingo.com / .cn | 3 | Phone verification |
| anonymous.duolingo.com | 1 | Anonymous endpoint |
| xs.duolingo.com / xs-ga.duolingo.com | 2 | Experiment/analytics related |
| excess.duolingo.cn / excess-dev.duolingo.com | 2 | Internal/dev |
| spam-control-api.duolingo.com | 1 | Spam control |
| wechat-backend-api-prod.duolingo.cn | 1 | CN WeChat backend |
| math-prod.duolingo.com / math-visuals-prod.duolingo.com | 2 | Math prod |
| okta.duolingo.com | 1 | SSO/internal |
| grade-static.duolingo.cn / images-static.duolingo.cn / data-static.duolingo.cn / explanations-static.duolingo.cn / alphabets-resources.duolingo.cn | 1 each | CN static/resources |
| duolingo-leaderboards-prod.duolingo.com / .cn | 1 each | Leaderboards |
| duolingo-achievements-prod.duolingo.com / .cn | 1 each | Achievements |
| duolingo-duoradio-prod.duolingo.cn | 1 | CN DuoRadio |
| duolingo-adventures-*.duolingo.cn / duolingo-maker-*.duolingo.cn | 1 each | CN maker/adventures assets |

## Publicly observed endpoints (safe, no auth)
- `GET https://www.duolingo.com/api/1/version_info` -> 200 JSON (includes `tts_base_url`, `tts_cdn_url`, etc.).
- `GET https://www.duolingo.com/2017-06-30/config` -> 200 JSON (course language map; saved to `assets/duolingo_config.json`).

## Limits relevant to "1:1" claim
- The domains above are real evidence, but **calling private Duolingo app endpoints requires app auth/session behavior and may be protected/legal/unstable**; this project does not reproduce Duolingo's private backend.
- **Lesson content is server-delivered** (not present in APK). This port uses local demo lesson content.
- Account/friends/league/shop/purchases/progress sync are local demo flows in this port.
- No matched runtime capture + same account/state means pixel-perfect whole-app 1:1 cannot be certified.
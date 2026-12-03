# 후보자 진도 API (Cloudflare Workers + KV)

비밀키·토큰은 이 저장소에 넣지 않습니다.

## 한 번만 할 일

1. Cloudflare 계정에서 API 토큰을 만듭니다. 권한은 Account / Workers Scripts Edit, Workers KV Storage Edit, User / User Details Read 정도면 됩니다.
2. 이 폴더에서 `wrangler login` 또는 `WRANGLER_SEND_METRICS=false npref wrangler` 대신 토큰을 `CLOUDFLARE_API_TOKEN`으로 씁니다.
3. `npx wrangler kv namespace create PROGRESS` 로 KV를 만들고, 나온 id를 `wrangler.toml`의 `[[kv_namespaces]]`에 넣습니다.
4. 관리 키는 채팅에 붙여 넣지 말고, 보안 입력폼으로 받은 뒤 `npx wrangler secret put ADMIN_KEY`로만 등록합니다. 소스·채팅·저장소에 남기지 않습니다.
5. `npx wrangler deploy` 후, 앱의 `js/config.js`에 `window.YY_API_BASE = "https://<worker>.workers.dev";` 를 넣고 사이트를 다시 배포합니다.

로컬 시험은 `node mock-server.mjs`로 같은 API를 띄울 수 있습니다. 이때 관리 키는 환경 변수 `ADMIN_KEY`만 쓰고, 파일은 gitignore됩니다.

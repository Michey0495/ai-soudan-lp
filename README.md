# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

## 予約フォームの送信

予約フォームは`/api/consult`に送信し、サーバー関数がSMTPで運営あての通知を送ります。VercelのEnvironment Variablesに次の値を設定してください。

| 環境変数 | 必須 | 意味 |
|---|---|---|
| `SMTP_HOST` | 必須 | SMTPサーバーのホスト名 |
| `SMTP_PORT` | 任意 | SMTPのポート番号。未設定時は465 |
| `SMTP_USER` | 必須 | SMTPの認証ユーザー名 |
| `SMTP_PASS` | 必須 | SMTPの認証パスワード |
| `MAIL_FROM` | 必須 | 差出人のメールアドレス |
| `NOTIFY_EMAIL` | 必須 | 申込の通知を受け取る運営のメールアドレス |
| `ALLOWED_ORIGINS` | 任意 | 送信を許可するOriginをカンマ区切りで指定。未設定時は本番の2ドメイン |

必須の値が1つでも無い場合、APIは503を返し、画面には送信失敗の文言が表示されます。

送信にはXserverのメールアカウント`contact@ai-soudan.jp`を使います。ai-soudan.jpはSMTP認証の国外アクセス制限を有効にしているので、`vercel.json`の`regions`でサーバー関数を東京リージョン（`hnd1`）に固定しています。リージョンを変えると、SMTPの認証が拒否されます。

# 日本の税金ビジュアライゼーション・プロジェクト 仕様書

## 0. プロジェクトの目的と最終ゴール

日本国民・在日外国人・海外からの関心者に対して、**「税金がどこから来て、どこに使われているか」を30秒で理解できる**シンプルなWebサイトを作る。Estonia の `workinestonia.com/everyday-life/taxes-and-legal/` の "where does the tax money come from?" / "where does the tax money go?" セクションが直接的なリファレンス。

ただしEstoniaと違い、**過去20年分の時系列データ**を提示することで、社会保障費の膨張・国債費の推移・税収構造の変化が直感的にわかるようにする。

### 成功基準（Definition of Done）
- 初訪問のユーザーが10秒で「直近年度の税収/歳出の上位3カテゴリ」を理解できる
- 30秒で「過去20年でどの項目が増えたか」が把握できる
- 日本語/英語/中国語の3言語で同等品質の表示
- LCP < 2.5s、Lighthouse Performance スコア 90+
- モバイルファースト（スマホで完結する設計）

## 1. 技術スタック（厳守）

### フロントエンド
- **Next.js 15+** (App Router, SSR/SSG)
- **TypeScript** (strict mode)
- **shadcn/ui** + **Radix UI** primitives
- **Tailwind CSS v4**
- **Recharts** または **visx** でチャート（shadcn/ui chart components 優先）
- **next-intl** で i18n（App Routerと相性が良い）
- バックエンドAPIは**作らない**。Next.jsの `app/api/*/route.ts` で静的JSONを配信するか、`public/data/*.json` を直接フェッチ

### データパイプライン
- **Python 3.11+**
- **uv** でパッケージ管理（`pyproject.toml`）
- **pandas**, **openpyxl** (Excel処理), **httpx** (ダウンロード), **pydantic** (スキーマ検証)
- 出力は型付きJSONで `web/public/data/` に配置

### モノレポ構成
```
tax-japan/
├── data-pipeline/
│   ├── pyproject.toml
│   ├── src/
│   │   ├── fetch.py         # 財務省Excelをダウンロード
│   │   ├── normalize.py     # 分類コード統一、年度整合
│   │   ├── translate.py     # 3言語の用語マスター
│   │   ├── deflate.py       # CPI/GDPデフレーターで実質値に変換
│   │   └── build.py         # 最終JSON生成
│   ├── raw/                 # ダウンロードしたExcel原本
│   ├── intermediate/        # 中間ファイル
│   └── tests/
├── web/
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx              # トップ
│   │   │   ├── revenue/page.tsx      # 詳細：税収
│   │   │   └── expenditure/page.tsx  # 詳細：歳出
│   │   └── api/data/[year]/route.ts  # 任意：年度別JSON
│   ├── components/
│   │   ├── ui/                       # shadcn/ui
│   │   ├── charts/                   # ドメイン固有チャート
│   │   └── layout/
│   ├── lib/
│   │   ├── data.ts                   # データ取得ユーティリティ
│   │   └── format.ts                 # 数値フォーマット（兆/billion/亿）
│   ├── messages/
│   │   ├── ja.json
│   │   ├── en.json
│   │   └── zh.json
│   └── public/data/
│       ├── revenue.json
│       ├── expenditure.json
│       ├── meta.json
│       └── categories.json
└── README.md
```

## 2. データソースと取得方針

### 一次ソース（優先順）
1. **財務省 統計表一覧**: https://www.mof.go.jp/policy/budget/reference/statistics/data.htm
   - 第19表(2): 昭和60年度以降主要経費別分類による一般会計歳出当初予算及び補正予算
   - 第20表: 昭和42年度以降主要経費別分類による一般会計歳出予算現額及び決算額
   - 主要科目別歳入額のテーブル
2. **財務省 税収に関する資料**: https://www.mof.go.jp/tax_policy/summary/condition/a03.htm
   - 昭和25年度以降の税目別税収の推移（Excel）
3. **総務省統計局 日本の統計 第5章 財政**: https://www.stat.go.jp/data/nihon/05.html
   - 5-4 一般会計主要科目別歳入額
   - 5-6 一般会計主要経費別歳出額

### データ範囲
- **対象年度**: 直近の確定決算年度から遡って20年分（例: FY2005–FY2024）
- **当初予算 vs 決算**: 決算ベースを基本とし、最新年度のみ予算ベース（フラグで明示）
- **会計範囲**: 一般会計のみ（特別会計はv2で検討。ただしREADMEに「一般会計のみであることの意味」を明記）

### 分類変更への対応（重要）
財務省の科目分類は20年で複数回変わっている。例:
- 「恩給関係費」が独立項目→社会保障関係費に統合
- 「経済協力費」「中小企業対策費」など細目の扱いの変化
- 復興特別所得税の扱い（東日本大震災後）

→ `data-pipeline/src/normalize.py` で**安定した独自分類スキーマ**（v1）を定義し、年度ごとに原データの科目を独自分類にマッピングする。マッピング規則は `mapping.yaml` で管理してテスト可能にする。

### 物価調整
- 名目値だけでなく**実質値（基準年: 直近年）**も提供
- GDPデフレーター（内閣府）で換算
- フロント側でユーザーが切り替えられるトグルを用意

## 3. データスキーマ（最終JSON）

### `public/data/categories.json`
```json
{
  "revenue": [
    {
      "id": "income_tax",
      "labels": { "ja": "所得税", "en": "Income Tax", "zh": "所得税" },
      "color": "#...",
      "description": { "ja": "...", "en": "...", "zh": "..." }
    }
  ],
  "expenditure": [
    {
      "id": "social_security",
      "labels": { "ja": "社会保障関係費", "en": "Social Security", "zh": "社会保障" },
      "color": "#...",
      "description": { "ja": "年金・医療・介護・子育てなど", "en": "...", "zh": "..." }
    }
  ]
}
```

### `public/data/revenue.json`
```json
{
  "schema_version": "1.0",
  "unit": "100M_JPY",
  "currency": "JPY",
  "years": [
    {
      "fiscal_year": 2024,
      "data_type": "budget|settlement",
      "total": 1152345,
      "categories": {
        "income_tax": 178000,
        "corporation_tax": 175000,
        "consumption_tax": 235000,
        "...": 0,
        "public_bonds": 350000,
        "other_revenue": 50000
      }
    }
  ]
}
```

### `public/data/expenditure.json`
同様のフォーマット。

### `public/data/meta.json`
```json
{
  "last_updated": "2026-04-26",
  "data_sources": [
    { "name": "財務省 統計表", "url": "...", "accessed": "..." }
  ],
  "deflator": { "base_year": 2024, "values": { "2005": 0.95, ... } },
  "notes": { "ja": "...", "en": "...", "zh": "..." }
}
```

## 4. ページ設計

### `/[locale]` (トップ)
**Above the fold（最重要）:**
- ヒーロー: 「税金はどこから来て、どこに行くのか」（言語ごと）
- 年度セレクター（デフォルト: 最新年度）
- 左右2カラム（モバイルでは縦積み）:
  - 左: "税収の内訳" ドーナツチャート + 上位5カテゴリのリスト（％表示）
  - 右: "歳出の内訳" ドーナツチャート + 上位5カテゴリのリスト（％表示）

**スクロールしたら表示:**
- 「20年の推移」ストックチャート（積み上げ面グラフ） — 税収・歳出を切り替え可能
- 「ハイライト」: 「20年で社会保障費は1.X倍に」「消費税収は20年で2.X倍に」などの自動生成インサイト
- 名目/実質トグル
- データソースと注釈（折りたたみ）

### `/[locale]/revenue` と `/[locale]/expenditure`
詳細ページ。各カテゴリを深掘りできる。
- カテゴリ別の20年推移
- 内訳のドリルダウン（例: 社会保障関係費 → 年金/医療/介護...は v1 ではスコープ外、v2）

## 5. UI/UXガイドライン

### デザイン原則
- **数字を主役にする**。チャートのラベルや凡例より、`33.2%` や `38兆円` などの数字を目立たせる
- 公的サイトっぽい固さを避け、現代的で清潔なエディトリアル感
- カラーパレットは**低彩度**で渋め。一次配色2〜3色＋カテゴリ色（10色程度のシリーズ）
- **dark/light両対応**（shadcn/uiの標準）
- アニメーションは控えめ。チャート初期描画と数値カウントアップ程度

### コンポーネント
- すべて shadcn/ui の Card, Tabs, Select, ToggleGroup, Tooltip を活用
- カスタムチャートはshadcn/uiのChart wrapperを使用（recharts based）
- 数値フォーマットは言語ごと:
  - ja: `38.3兆円` / `1,150億円`
  - en: `¥38.3 trillion` / `¥115 billion`
  - zh: `38.3万亿日元` / `1,150亿日元`

## 6. 多言語化要件

### 言語切り替え
- URLベース: `/ja`, `/en`, `/zh`
- デフォルト: `/ja`
- 言語切り替えUIはヘッダーに配置（言語名を各言語で表示: 日本語 / English / 中文）
- ブラウザ言語の自動検出は**しない**（デフォルトは常に日本語、選択は明示的）
- `Accept-Language` ヘッダで初回リダイレクトはOK、ただしクッキーで上書き可能

### 翻訳粒度
- UI文字列: `messages/{locale}.json` で next-intl 形式
- データ内のカテゴリ名・説明: `categories.json` に内包
- カテゴリ翻訳は専門用語のため、`財務省 英訳辞典`（公式）と中国語は中国財政部の慣用訳に準拠
- README に翻訳チェックリストと参照ソースを書く

## 7. 実装フェーズ（Claude Code への指示として）

このプロジェクトは**4フェーズに分けて実装**してほしい。各フェーズの完了時に動作確認できる状態をつくる。

### Phase 1: データパイプライン骨格（最優先）
- `data-pipeline/` を初期化（`uv init`）
- 1年度分（最新年度）の歳入・歳出Excelを手動DL → `raw/` に配置する想定でOK
- `normalize.py` で1年度分のJSONを生成 → `web/public/data/` にコピー
- カテゴリマスタ（`categories.json`）を3言語で作成（最初は主要10カテゴリでOK）
- **完了基準**: 1年度分の正規化されたJSONが3つ生成される

### Phase 2: フロントエンド最小実装
- Next.js + Tailwind + shadcn/ui のセットアップ
- next-intl で `/ja` `/en` `/zh` の3ロケート
- トップページに最新年度のドーナツチャート2つ + 上位カテゴリリスト
- 言語切り替え動作
- **完了基準**: 3言語でトップページが表示され、最新年度のデータが正しく出る

### Phase 3: 20年データの取り込みと時系列
- パイプラインを20年分対応に拡張
- 分類変更マッピングの実装とテスト
- 積み上げ面グラフの追加
- 名目/実質トグル（GDPデフレーター適用）
- **完了基準**: 20年の推移が滑らかに表示される

### Phase 4: 仕上げ
- 詳細ページ（`/revenue`, `/expenditure`）
- ハイライト自動生成（20年比較）
- メタデータ表示・データソース明示
- パフォーマンス最適化（画像、フォント、JSONプリロード）
- SEO（OGP、メタタグ、サイトマップ、robots.txt）
- **完了基準**: Lighthouseで全カテゴリ90+

## 8. 実装の注意事項

### データの誠実さ
- **数字をいじらない**。原データに敬意を払い、丸めや概算は表示時のみ
- 出典を必ず明記。ホバーで参照元のExcelファイル名と財務省URLを表示できるとベター
- 「予算」と「決算」を区別し、混在させない

### Excelスクレイピングの罠
- 財務省Excelはマージセル・複数行ヘッダ・年度の列横展開が多い
- 列名は西暦と元号が混在することがある（昭和60年度=1985年度など）
- 億円単位 vs 百万円単位 が表によって違う → 必ず単位を明示してから処理
- 「-」「△」「※」「（注）」など特殊記号の取り扱いに注意

### パフォーマンス
- すべてのデータJSONは `<200KB` を目標（gzip後 `<50KB`）
- ページごとに必要なJSONだけ読み込む
- ISG/SSG を活用し、データ更新時はビルド再実行で対応

### アクセシビリティ
- チャートには必ず `<table>` ベースのフォールバック（aria-label or visually-hidden）
- 色だけに頼らない（パターン or テキストラベル併記）
- キーボードナビ対応

## 9. 最初のタスク（Claude Code に最初に依頼する内容）

```
このリポジトリのCLAUDE.mdを読んで、Phase 1のデータパイプライン骨格を実装してください。
具体的には:

1. data-pipeline/ ディレクトリを uv init で初期化し、必要な依存
   (pandas, openpyxl, httpx, pydantic, pyyaml) を追加
2. 以下のファイルをスタブとして作成:
   - src/fetch.py
   - src/normalize.py  
   - src/translate.py
   - src/build.py
   - mapping.yaml（カテゴリマッピング規則）
3. categories.json を3言語の主要10カテゴリ程度で作成
4. ダミーの1年度分データから revenue.json, expenditure.json, meta.json を
   生成できるパイプラインの最小動作版を作成
5. README.md に「Excel原本をどこから取得するか」「raw/ にどう配置するか」
   を明記

財務省データの実際のExcelダウンロードと厳密な分類マッピングは
Phase 3まで持ち越して構いません。
まずは「型としてのパイプライン」を完成させてください。
```

## 10. 参考リンク

- Estonia (リファレンス): https://workinestonia.com/everyday-life/taxes-and-legal/
- 財務省 統計表一覧: https://www.mof.go.jp/policy/budget/reference/statistics/data.htm
- 財務省 税収資料: https://www.mof.go.jp/tax_policy/summary/condition/a03.htm
- 財務省 日本の財政関係資料: https://www.mof.go.jp/policy/budget/fiscal_condition/related_data/
- 国税庁 税の学習コーナー: https://www.nta.go.jp/taxes/kids/hatten/
- TOKYO CivicWorks 国の予算見える化サイト（先行事例）: http://budget.civic-works.tokyo
- next-intl: https://next-intl.dev/
- shadcn/ui charts: https://ui.shadcn.com/charts

---

このCLAUDE.mdは生きたドキュメントです。Phase進行中に判明した追加要件・除外項目はここに追記してください。

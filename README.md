# Japan Tax Visualization

「税金はどこから来て、どこに使われているか」を 30 秒で理解できる Web サイト。
日本語 / English / 中文 の 3 言語対応、過去 20 年分の時系列データを掲載予定。

詳しい仕様・成功基準・デザイン原則は [`CLAUDE.md`](./CLAUDE.md) を参照。

## 現在のステータス

| Phase | 内容 | 状態 |
|---|---|---|
| 1 | データパイプライン骨格 + FY2025 ダミーデータ | ✅ 完了 |
| 2 | Next.js + 3 言語トップページ（ドーナツ × 2 + カテゴリリスト） | ✅ 完了 |
| 3 | 過去 20 年データの取り込み・積み上げ面グラフ・実質値トグル | ✅ 完了 |
| 4 | 詳細ページ・ハイライト・SEO・Lighthouse 90+ | ⬜ 未着手 |

### Phase 3 で取り込んだ範囲
- FY2005–FY2024 を **決算（settlement）**、FY2025 を **当初予算（budget）**として 21 年分
- 歳出は財務省 第20表 (`mof_expenditure_settlement.xlsx`) の年度別シートをパース
- 歳入は 第4表 (`mof_revenue_settlement.xlsx`) + 税収推移 (`zeisyu.xls`) を結合
- GDP デフレーター（2015年基準を FY2025 に再基準化）で名目↔実質を換算可能
- フロント: 21 年積み上げ面グラフ（Tabs で歳入/歳出切替）+ ドーナツ年度連動 + URL ベースの状態（`?year=2014&basis=real`）

## ディレクトリ構成

```
japan-tax/
├── CLAUDE.md                  # 仕様書（生きたドキュメント）
├── data-pipeline/             # Python (uv): MOF Excel → 正規化 JSON
│   ├── pyproject.toml
│   ├── mapping.yaml           # 原科目 → 独自カテゴリ ID のマッピング
│   ├── raw/                   # 原データ（Phase 1: 手動 YAML / Phase 3: MOF Excel）
│   ├── intermediate/          # 中間生成物（gitignore 対象）
│   ├── src/
│   │   ├── schema.py          # pydantic スキーマ
│   │   ├── fetch.py           # MOF Excel ダウンロード（Phase 3 で実装）
│   │   ├── normalize.py       # 細目を独自 ID に集約
│   │   ├── translate.py       # categories.json との整合性検証
│   │   └── build.py           # オーケストレータ
│   └── tests/
└── web/                       # Next.js 16 (App Router, Tailwind v4)
    ├── app/
    │   ├── globals.css
    │   └── [locale]/
    │       ├── dictionaries.ts    # ja/en/zh メッセージのロード
    │       ├── layout.tsx         # html lang・フォント・ヘッダー
    │       └── page.tsx           # トップ（year/basis を URL から読む）
    ├── components/
    │   ├── ui/                    # shadcn 風 Card / Select / Tabs / ToggleGroup
    │   ├── charts/                # ドーナツ + カテゴリリスト + 積み上げ面 + Trend section
    │   └── layout/                # Header / LocaleSwitcher / YearSelector / BasisToggle
    ├── lib/
    │   ├── data.ts                # public/data/*.json 読み込み + applyDeflator + buildTimeSeries
    │   ├── format.ts              # 億円 → 兆/trillion/万亿 変換
    │   ├── locales.ts             # SUPPORTED_LOCALES, Locale 型
    │   └── utils.ts               # cn() = clsx + tailwind-merge
    ├── messages/
    │   ├── ja.json
    │   ├── en.json
    │   └── zh.json
    ├── proxy.ts                   # / → /ja リダイレクト（Next.js 16 で middleware から改称）
    └── public/data/               # パイプライン出力先（21 年分）
        ├── categories.json
        ├── revenue.json           # FY2005–FY2025
        ├── expenditure.json       # FY2005–FY2025
        └── meta.json              # data_sources + deflator (multipliers)
```

## data-pipeline の使い方

### 前提
- Python 3.11+
- [`uv`](https://docs.astral.sh/uv/)

### 初回セットアップ
```bash
cd data-pipeline
uv sync
```

### パイプライン実行
```bash
cd data-pipeline
uv run python -m src.build
```

`raw/fy*.yaml` をすべて読み、`mapping.yaml` で集約し、
`../web/public/data/` に `revenue.json` / `expenditure.json` / `meta.json`
を出力する。`categories.json` は手編集ファイル（パイプラインは整合性チェックのみ）。

### テスト
```bash
cd data-pipeline
uv run python -m unittest tests.test_pipeline -v
```

## 原データの入手と raw/ への配置

### FY2025（当初予算）
`raw/fy2025.yaml` のみ手動で作成済み。
出典: 財務省「日本の財政関係資料 令和 7 年 10 月」p.1〜2 の歳入・歳出円グラフ。
- PDF: <https://www.mof.go.jp/policy/budget/fiscal_condition/related_data/202510_01.pdf>
- 単位: 億円 (`100M_JPY`)
- 種別: 当初予算 (`budget`)

### FY2005–FY2024（決算）
Phase 3 で `raw/excel/` 配下の 3 ファイルから自動生成:

```bash
cd data-pipeline
# 1. Excel をダウンロード（既に raw/excel/ にあれば不要）
uv run python -c "from src.parse_excel import EXCEL_DIR; print(EXCEL_DIR)"
# 2. パース → raw/fy{2005..2024}.yaml を出力
uv run python -m src.parse_excel
# 3. 通常のビルド
uv run python -m src.build
```

`raw/excel/` に置く Excel ファイル:

| ファイル名 | 内容 | URL |
|---|---|---|
| `mof_revenue_settlement.xlsx` | 第 4 表: 一般会計歳入主要科目別**決算**（昭和57〜） | <https://www.mof.go.jp/policy/budget/reference/statistics/04.xlsx> |
| `mof_expenditure_settlement.xlsx` | 第 20 表: 主要経費別歳出**決算**（昭和42〜、年度別シート） | <https://www.mof.go.jp/policy/budget/reference/statistics/20.xlsx> |
| `mof_tax_revenue_history.xls` | 税収推移: 税目別税収（昭和54〜、`.xls` 形式注意） | <https://www.mof.go.jp/tax_policy/summary/condition/zeisyu.xls> |

#### Excel 単位の罠
- 第 4 表: **百万円** (parse 時に `/ 100` で 億円 に変換)
- 第 20 表: **千円** (parse 時に `/ 100,000` で 億円 に変換)
- 税収推移: **億円**（変換不要）

新しい原科目名が登場したら必ず `mapping.yaml` に追記する
（追記漏れは `MappingError` で検出される）。

### 配置ルール
- ファイル名は西暦 4 桁で `fy2025.yaml`, `fy2024.yaml`, ...（元号は使わない）
- 単位は必ず**億円**で揃える（百万円単位の表は事前に変換）
- `data_type` は `budget`（予算）または `settlement`（決算）— 混在禁止
- `source` フィールドに「PDF/Excel ファイル名 + ページ/シート」を必ず記載

## カテゴリ設計

`web/public/data/categories.json` が唯一のソース・オブ・トゥルース。
歳入 6 カテゴリ + 歳出 7 カテゴリ = 計 13 カテゴリで、各々に
日本語 / 英語 / 中国語のラベルと説明、表示色を保持する。

新しいカテゴリを追加する場合:
1. `categories.json` にエントリ追加（3 言語必須）
2. `mapping.yaml` で原科目 → 新 ID の対応を追加
3. `uv run python -m src.build` で整合性チェック

## データ品質ポリシー

- 数字に手を加えない。原データの値をそのまま採用する。
  公表値との丸め誤差は raw YAML のコメントで説明する。
- 「予算」と「決算」を混在させない。
- 一般会計のみを対象（特別会計は v2 検討）。

## web の使い方

### 前提
- Node.js 22+
- npm

### 初回セットアップ
```bash
cd web
npm install
```

### 開発サーバ
```bash
cd web
npm run dev
# → http://localhost:3000 （/ は /ja に 307 リダイレクト）
```

### 本番ビルド
```bash
cd web
npm run build
npm run start
```

ビルド時に `/ja`, `/en`, `/zh` の 3 ロケールを SSG。
`web/public/data/*.json` をサーバ側で `fs.readFile` するため、
パイプラインを再実行 → `npm run build` を再実行することでデータ更新が反映される。

### 仕様書からの逸脱（Phase 2 で確定したもの）

CLAUDE.md は「生きたドキュメント」なので以下を Phase 2 の判断として残しておく:

1. **`next-intl` を使わず Next.js 公式の dictionary パターンを採用**
   理由: Next.js 16 が `params: Promise<...>` に変わり、`middleware` が `proxy` に改称された直後で
   サードパーティ i18n ライブラリの互換性に賭けるリスクが大きい。
   要件は「3 言語、URL ベース、サーバー描画、ブラウザ自動検出オフ」だけなので、
   `app/[locale]/dictionaries.ts` + JSON インポートで十分。
   ICU プレースホルダ（`{year}` 等）は `format()` ユーティリティで素朴に置換。
2. **shadcn/ui CLI を使わず手書き**
   理由: CLI は対話式 + ネットワーク依存で CI/再現性が落ちる。
   shadcn のスタイル（Tailwind + Radix + cva）に倣って `components/ui/` に最小実装した。
3. **`middleware.ts` ではなく `proxy.ts`**
   Next.js 16 で改称されたため公式の最新名称を使用。
4. **チャートは recharts 直接利用、shadcn の Chart wrapper は未導入**
   wrapper は recharts の薄いラッパでしかなく、現時点で凝った凡例カスタマイズは不要。
   ドーナツは `next/dynamic({ ssr: false })` でクライアント専用にマウント
   （`ResponsiveContainer` は SSG 中に dim=-1 警告を出すため）。

これらは Phase 3〜4 の進行で必要になれば再検討。

### 仕様書からの逸脱（Phase 3 で確定したもの）

5. **GDPデフレーターは近似値**
   `data-pipeline/raw/deflator.yaml` に内閣府 SNA / IMF WEO の公表値に近い
   2015年基準の値を **±1pp 程度の精度で手書き** している。Phase 3 のゴールは
   「名目↔実質の対比体験」であり、学術的精度ではないため割り切った。
   厳密値が必要になった時点で内閣府 PDF / API から差し替える。
6. **searchParams 導入で `[locale]` ページが動的レンダリング扱いに**
   `?year=` と `?basis=` を読むため SSG → Server-rendered on demand に
   切り替わる。データは静的 JSON を `fs.readFile` するだけなので
   実質的なレイテンシ増は無視できるレベル。
7. **fetch.py は依然スタブ**
   Phase 3 の Excel ダウンロードは `httpx` の単発スクリプトで実施しており、
   `src/fetch.py` の `MOF_SOURCES` は参照用定数のまま。定期更新を回す
   タイミングで自動化する。

## ライセンス

未定。データ出典（財務省）は適切にクレジットすること。

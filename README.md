https://hrmc.ngs.computer/

## やりたいことリストの編集

トップページの `Future` は `future.json` だけで編集できます。

- `intro`: セクションの紹介文
- `items`: 上から表示する目標の一覧
- `stage`: `now`（現在）、`next`（次）、`future`（いつか）のいずれか
- `title`: 目標の名前
- `desc`: 説明
- `tags`: 関連する言葉。不要なら `[]`

項目を増やすときは、`items` 内の `{ ... }` をカンマで区切って追加してください。

gh workflow run update-charts.yml
> ビルドchart SVGsの

gh run watch
> 途中経過を見る

action
./scripts/setup-dispatch.sh --all
## 名前・SNSの検索向け設定

`content.json` の `identity` で本名・別名・説明を、`terminal.socialLinks` で公開するプロフィールURLを管理します。個人以外の関連アカウントには `"identity": "related"` を付け、本人を示す `sameAs` から除外します。`links.items` はカードの色・アイコンなどの表示設定です。

変更後は `sbcl --script scripts/build-seo.lisp` を実行してください（Common Lisp / SBCL、追加Lispライブラリ不要）。トップ・Aboutの静的HTML、構造化データ、`robots.txt`、`sitemap.xml` を更新します。GitHub Pagesへのデプロイ時にもSBCLをインストールして自動実行します。ローカルのSBCLはmacOSなら `brew install sbcl`、Ubuntuなら `sudo apt-get install sbcl` で導入できます。

公開後はGoogle Search Consoleで `/sitemap.xml` を送信し、トップ・AboutのURL検査からインデックス登録をリクエストできます。各SNS側のプロフィールにも名前・別名とこのサイトへのリンクを掲載すると、対応関係を伝えやすくなります。検索への反映や順位、各SNSの掲載は検索エンジン側の判断によります。

## テーマ設定

`theme.jsonc` の `preset` でサイトのテーマを選べます。

既定は macOS テーマ・Ghost 配色です。URL指定やブラウザに保存した配色がある場合は、そちらを優先します。

- `macos`: macOSのデスクトップ風。グラデーションの壁紙、半透明のメニューバー、ウィンドウ風カードを表示します。
- トップページを `/?theme=macos` で開くと、設定ファイルを変更せずプレビューできます。
- 常時使用する場合は `"preset": "macos"` に変更してください。
- 開発者コンソールでも `theme.setPreset('macos')` で切り替え、`theme.reset()` で設定値に戻せます。
- macOSテーマの上部メニューにある表示モードで「自動・ライト・ダーク」を切り替えられます。「自動」は端末の設定に追従し、選択はブラウザに保存されます。
- macOSのカラーテーマはHome／Photos上部の「Classic・Ghost・Mono・Ocean・Rose」から選べます。Ghostは青緑・ミント・淡い緑、Monoは従来のGhostの無彩色、Oceanは青緑、Roseはピンク系です。ライト／ダークとは独立して選択でき、ページ間で共有・保存されます。

### 見た目を指定した共有リンク

Home／Photos のカラーテーマを開き、「この見た目のリンクをコピー」を押すと、現在のサイト・カード・配色・明暗を指定したURLをコピーできます。コピーできない環境では、選択してコピーできるURL欄を表示します。

例: `https://hrmc.ngs.computer/?theme=macos&palette=engraving&appearance=dark`

| パラメータ | 指定できる内容 |
| --- | --- |
| `theme` | `theme.jsonc` のプリセット名。例: `macos`、`digital`、`vault`、`workshop` |
| `site` | `theme.jsonc` の `siteThemes` の名前。背景などサイトのテーマを個別指定 |
| `card` | `theme.jsonc` の `cardThemes` の名前。作品カードのテーマを個別指定 |
| `palette` | `seasonal`、`classic`、`ghost`、`mono`、`ocean`、`rose`、`engraving` |
| `appearance` | `light`、`dark`、`system` |
| `season` | `spring`、`summer`、`autumn`、`winter`。季節配色の季節を固定 |

`site`・`card` は `theme` の対応する設定より優先します。配色・明暗はmacOSの表示に適用されます。URLの有効な指定はブラウザの保存設定より優先され、開くだけではその指定を保存しません。画面で手動変更した選択は通常どおり保存します。不明な値は無視します。

コピーしたリンクでは、端末や開いた時期が違っても同じ見た目になるよう、表示中の明暗と季節を固定します。受け取る人の端末設定に合わせたい場合は `appearance=system`、季節を自動更新したい場合は `palette=seasonal` にして `season` を省略してください。現在のページ・アンカー・その他のパラメータは維持します。

### スター数の生成

`node scripts/gen-stars.js`（または `sbcl --script scripts/gen-stars.lisp`）で `charts/stars.json` を更新します。SBCLとNode.js 20以上が必要です。Common Lispがリンク収集・URL正規化・重複除去・値の検証・取得失敗時の保存値引き継ぎを担当し、Node.jsは公開ページの取得を担当します。JSON処理はSEO生成と `scripts/json.lisp` を共用しています。

GitHub Actionsで15分ごとに実行します。GitHubのスター数とCurseForgeのFavorite（お気に入り数）は、公開ページから取得します。CurseForge公式APIの `thumbsUpCount` は別の指標なので使用しません。アクセス拒否や解析失敗時は確認済みのお気に入り数だけを維持し、旧形式の高評価数は引き継ぎません。ページからの自動取得はCurseForge側のアクセス制限により失敗する場合があります。`CURSEFORGE_API_KEY` は引き続きダウンロード数の取得に使用します。ブラウザは生成済みの `charts/stars.json` だけを読み込みます。Lispは生成時のみ動くため、閲覧者側に追加の実行負荷はかかりません。

ローカル表示では `CURSEFORGE_API_KEY` を設定して `./serve.sh` を起動すると、CurseForge公式APIから高評価数（`thumbsUpCount`）を15秒間隔で取得して表示します。APIキーがない場合や取得に失敗した場合、CurseForgeの値は `—` と表示します。公開サイトはGitHub Pagesの静的配信のため、このライブ取得はローカル表示に限られます。

検証: `sbcl --script scripts/test-gen-stars.lisp`、`sbcl --script scripts/test-build-seo.lisp`。

### 写真カタログとローカルサーバー

写真一覧の生成: `sbcl --script scripts/photo-catalog.lisp`。`photos/data.json` の説明・キャプションを引き継ぎ、画像フォルダーから一覧を更新します。

ローカル表示: `./serve.sh`（既定8000番、`./serve.sh 3000`で変更）。SBCLだけで静的ファイルと写真一覧を配信し、写真の追加・削除をリクエストごとに反映します。追加Lispライブラリは不要です。

検証: `sbcl --script scripts/test-photo-catalog.lisp`。

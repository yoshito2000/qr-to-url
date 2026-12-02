# qr-to-url

iPhone向け・画像を端末内で解析してQRコードからURLを取り出すWebアプリ。

## 使い方
公開先（Pagesの設定完了後）: https://yoshito2000.github.io/qr-to-url/
1. Safariで開き、「写真・スクリーンショットを選択」または「カメラで撮影」を押します。
2. 画像の選択後、自動で解析します。
3. コピー、共有、またはURLを開くを選びます。URL以外もコピー・共有できます。
4. Safariの共有メニューからホーム画面に追加できます（オフライン動作は保証しません）。

## 安全性
- 画像・解析結果はブラウザー内で処理し、アップロード・記録・外部API通信を行いません。
- jsQRを同梱しているため、CDNへの接続は不要です。
- 明示的に操作した場合のみHTTP/HTTPSを開きます。認証情報付きURL、その他のスキームは開けません。
- QR内容はテキストとして表示し、HTMLとして解釈しません。リンク先の安全性そのものは保証しません。
- 共有時はユーザーが選択した共有先にデータが渡ります。
- 40MBを超える画像は拒否します。複数QRの一括認識、全画像形式、実機でのカメラ動作は保証していません。
- コピー・共有にはHTTPSおよびブラウザーの対応が必要です。非対応時は手動コピーできます。

## 構成
- index.html: UI、CSP
- app.js: 画像解析、URL判定、操作
- vendor/jsQR.js: jsQR 1.4.0（上流package.jsonの版、blob SHA 99ea9df26907009e5553233ffe03c529c1521739）
- vendor/LICENSE: Apache-2.0（上流ライセンスをそのまま同梱）
- .nojekyll: 静的配信
- tests/test_app.py: 生成QRを使用するブラウザーE2Eテスト

上流: https://github.com/cozmo/jsQR （実行時の追加依存なし。将来の更新時はライセンスと回帰テストを確認）

## ローカル実行・テスト
Python 3.11以降を想定。
```sh
python -m pip install qrcode==8.2 Pillow==11.3.0 playwright==1.55.0
python -m playwright install chromium webkit
python -m http.server 8000
# 別ターミナル
python tests/test_app.py
```
コピー・共有は自動テストではAPIのスタブを使用し、iPhoneの実際の共有シートとクリップボードは実機確認が必要です。

## GitHub Pages
Settings > Pages > Deploy from a branch > main > /(root) > Save。
リポジトリの公開範囲は変更しません。

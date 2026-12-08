# 國立暨南國際大學・微縮積木浮空島

暨大校園的黏土玩具風 3D 微縮浮空島，用 React Three Fiber 做的。電腦、手機的瀏覽器都能玩。

## 怎麼玩

- 拖曳旋轉、滾輪或兩指縮放。
- 點上方的「動態島」展開控制面板：
  - 切換時段：晨曦、晴空、魔幻黃昏、星空夜晚，也可以拖時間滑桿或自動播放。
  - 地標導覽：鏡頭飛到圖書館、研究生宿舍、櫻花林或全島。
  - 生態雷達：點正在出沒的動物，鏡頭會跟著牠，並顯示生態圖鑑小卡。
  - 地名標籤：可以全部開關，也可以依分類逐一開關（大樓、宿舍、體育場館、交通、景點）。
  - 飄落櫻花、天氣、季節。
- 畫面維持 45～60 FPS，太慢時自動降低畫質。
- 會跟著系統的「減少動態效果」設定：島不飄、鏡頭直接切換、櫻花預設關閉。

## 自己跑

```
npm ci
npm run dev      # http://localhost:5191
npm run build    # 輸出到 dist/
```

推上 `main` 後，GitHub Actions 會自動打包檢查。要部署到 GitHub Pages：先到 Settings → Pages 把 Source 設成「GitHub Actions」，再到 Actions 頁手動執行「Deploy to GitHub Pages」。私人儲存庫要付費方案才能用 Pages。

## 資料來源

- 校園的建築、道路與區域：© [OpenStreetMap](https://www.openstreetmap.org/copyright) 貢獻者，採 ODbL 授權。
- 校徽：國立暨南國際大學。

# 河牌研究所

用虚拟筹码练习单挑无限注德州扑克的 Next.js 网站。教学模式显示摊牌胜率、平局率、权益、跟注赔率和行动理由。实战模式可以在同一手牌中切换。

## 本地运行

需要 Node.js 20.9 或以上。

```bash
npm ci
npm run dev
```

打开 http://localhost:3000。默认陪练始终可用，使用实际手牌权益、底池赔率和少量随机诈唬。它只读取自己的底牌与公共牌。

教练假设对手底牌在未见牌中均匀分布。翻牌前到转牌用 Monte Carlo 估算，河牌枚举所有剩余对手组合。权益计入一半平局概率，胜率只统计独赢。行动建议使用牌力和底池赔率的启发式规则。

## 启用开源 CFR 研究陪练

[上游 CFR-NLHE-6max](https://github.com/dberweger2017/CFR-NLHE-6max) 发布了单挑自博弈训练模型。Next.js 通过上游对局服务发牌和出牌，界面继续提供同一套教学功能。不同模型使用各自的固定起始筹码。

1. 按[上游安装说明](https://github.com/dberweger2017/CFR-NLHE-6max#quick-start)安装 Python 运行环境，下载并验证模型。起步可用 [v0.4.0 HU20 模型](https://github.com/dberweger2017/CFR-NLHE-6max/releases/tag/v0.4.0)。
2. 在上游目录中启动服务。使用单模型发行版时，例如运行 `python -m src.play_api.server --policy models/B100M-HU20-current-seed-2026093001.json.gz`。
3. 在本项目的 `.env.local` 中写入以下配置。令牌来自上游服务生成的 `results/play-web/access.token` 文件。

```dotenv
PPOKER_CFR_URL=http://127.0.0.1:8765
PPOKER_CFR_TOKEN=替换为实际访问令牌
```

重启 Next.js 后，在牌桌的「对手」下拉框选择「CFR 研究陪练」。服务配置仅在 Next.js 服务端读取。这个配置适合本地或受限访问的训练环境。公开启用此接口前，应为模型服务配置用户访问控制和速率限制。

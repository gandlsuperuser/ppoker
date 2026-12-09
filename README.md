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

## 管理员后台和训练数据库

使用 Node.js 22.13 或更高版本运行 `npm run dev`，打开 `/admin`。本地开发账号为 `admin`，密码为 `8888`。每手结束后，网站将结果、模式、对手、底池及完成时间写入 `.data/training.sqlite`。后台最多显示最近 100 条记录。使用 `npm start` 本地验证生产构建时，可以显式设置 `PPOKER_LOCAL_DB=1`。

### 在 EdgeOne 部署

1. 在自己的 Supabase 项目 SQL Editor 运行 `db/training.sql`，创建记录表。
2. 在 EdgeOne 项目的环境变量设置中填写以下变量，然后重新部署。使用 Next.js 完整部署，构建命令为 `npm run build`，输出目录为 `.next`。
   - `SUPABASE_URL`：Supabase 项目 URL。
   - `SUPABASE_SECRET_KEY`：Supabase 服务端 Secret Key。
   - `PPOKER_ADMIN_PASSWORD`：管理员密码。如果要保持本地同样的登录方式，可设置为 `8888`。
   - `PPOKER_ADMIN_SECRET`：用于签发登录会话的随机密钥，至少 32 个字符。可以用 `openssl rand -hex 32` 生成。
3. 打开部署域名下的 `/admin`，用 `admin` 登录。

EdgeOne 上使用 Supabase 持久化，`PPOKER_LOCAL_DB` 仅用于本机。管理员密钥和数据库密钥都应设为服务端变量。训练记录由浏览器提交，适合查看练习活动。

## 二十一点练习

顶部 Blackjack 标签使用 MIT 授权的 [Blackjack Simulator](https://github.com/mhluska/blackjack-simulator) 处理发牌、庄家行动、结算和基础策略建议。牌桌采用六副牌、庄家软 17 停牌、自然二十一点赔付 3:2，支持要牌、停牌、加倍和分牌。保险自动跳过。每手用 10 枚练习筹码。

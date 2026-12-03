Winonela Pilates｜技术实现方案 v2.0

2026-12-03 · openGym 二次开发 · MVP 执行基线
上游：https://github.com/DuarteSantos8/openGym
配套：Winonela_Pilates_PRD_v2.0.md。本文取代 v1.0 的开发优先级；不代表已 Fork、修改、测试或上架。

1. 技术路线与不可扩张原则

目标不是开发新的健身平台架构，而是尽快交付一个 Winonela 品牌的可安装、可实际训练的 iOS / Android App。先沿用 openGym 原有 React/Vite/Zustand + Capacitor、原生 iOS/Android 工程、训练与存储流程。无需 Flutter、NestJS、微服务、新数据库或新 CMS 才能上线。复用现有 Web 服务仅限确实可用的媒体/支持页面，旧站不动。

决策

P0 做法

后续

UI

原有页面和主题为基础，换品牌、简化入口

按反馈重构局部

训练

原有 Routine/Programme、计时、记录，补视频入口及计时适配

P0.1 自动跟练状态机

数据

原有本地持久化与导出；不强制账号

P1 品牌登录/同步/旧数据迁移

内容

版本化自有 catalog、文件或清单、现有视频服务

按需远程清单/CMS

Apple Watch

已有能力真机验证，合格才发布

P1 完整联动

商业化

外部实物链接；无支付、无电商后台

P3 数字增值权益

2. 上游核对与基线锁定（E0）

截至 2026-12-03 公开 README、架构、移动端文档和 Releases 表明，openGym 已提供手机本地模式、训练编排/计时/记录、iOS/Android 原生包装和 Watch 能力；服务端为 Node/JSON，同步是可选项。v1.4.5 是此前文档记录的候选发行版，不断言它是最新。实际字段、脚本及兼容版本必须通过锁定的源码确认。

git clone https://github.com/DuarteSantos8/openGym.git winonela-pilates
cd winonela-pilates
git remote rename origin upstream
git fetch upstream --tags
git tag --sort=-version:refname | head -20
# 选经验证的稳定 tag；下列变量必须替换为真实值
# git switch -c winonela/mvp <verified-tag>
# git rev-parse HEAD

不覆盖原项目远端，不直接提交到 upstream。建立自己的 origin 和分支后再提交；将真实 tag、commit SHA、依赖锁、Node/npm、Xcode、Java/Gradle/Android SDK、构建命令、运行结果记录到 docs/UPSTREAM_BASELINE.md（建议新建）。若候选版编译失败，先按原始文档解决或切换已知稳定 tag，不在未验证主分支上大量改动。读取 package.json/lockfile、CI、MOBILE.md 和原生配置，使用项目实际脚本，不猜 npm 命令。

待核实的源码定位（v1.0 依据上游公开资料整理，不保证所有路径在选定 tag 存在）：

位置/机制

用途

frontend/src/App.jsx, views/, components/, sheets.jsx

页面导航、动作详情、训练/记录界面

frontend/src/store/useStore.js, useUI.js

持久化业务状态、UI 状态

frontend/src/lib/api.js, mobile.js, sync-merge.js

网络、原生桥接、同步

catalogue/exercises/, i18n/, media/

动作定义、翻译及资源

scripts/catalogue/build.mjs, validate.mjs

生成与校验动作目录

frontend/ios/, frontend/android/

Capacitor/Watch 原生工程

api/server.js、同步模块、api/openapi.yaml

可选上游服务器（P0 不要求部署）

E0 输出：原版两端构建/运行报告、功能可复用矩阵（实际测试通过/需改/不存在）、许可和素材清单、版本记录；确认上游定时训练、用户自定义动作/Programme/记录实际字段，再决定最小 patch。

3. MVP 架构

flowchart TB
  U[Winonela React UI / Capacitor iOS Android] --> S[openGym Store / Training / History]
  S --> L[本地持久化 / 备份导出]
  U --> C[Winonela Catalog / Official Routines]
  C --> M[自有视频 URL / 现有 CDN]
  U --> X[用户私人教学链接 / 系统浏览器]
  U --> B[品牌产品介绍 / Amazon 或官网]
  U -. 可选 .-> W[原生 Watch / Health]
  S -. P1 .-> A[Winonela Account / Sync]
  A -. P1 .-> OLD[旧站迁移适配器]

P0 可不部署应用 API；通过打包内容清单、现有可访问媒体 URL、静态支持页面即可运行。下载外部视频、云端保存私人照片、把上游公开服务器作为默认后端，均不是 P0 实现方案。设备没有网络时，已缓存的动作文字、计划、计时和记录必须能使用；视频未缓存时如实提示。若需要动态内容，仅先做只读静态 manifest + 缓存/内置回退，不先建设写入后台。

4. 品牌化与裁剪（E1）

建立一个小型 brand config（实际路径由 Agent 检查源码后确定），集中名称、主题色、支持网址、隐私链接、品牌器械/配件购买链接及 feature flags。示例标识 com.winonela.pilates 仅为建议，正式使用前核验可用性并由开发者主体确认；iOS/Android/Watch 不使用 upstream 的证书、推送或更新标识。Watch 扩展/伴侣 ID、App Group、Keychain access group 需与独立包名一致。

替换项目显示名、Web manifest、页面 title、图标/splash、默认主题、通知、帮助链接、商店 metadata 与截图。颜色不重新设计全部组件；先保留上游响应式、可访问性及暗色支持。

隐藏/移除：原品牌捐赠、项目社群、自托管配置、原项目 APK 自更新、无关 AI/自带 key/MCP、默认力量训练推荐及专属 1RM/杠铃功能；保留仍有价值的其他器械/计时/次数设置。不要全局盲替 openGym 字符串导致数据迁移键、协议字段、上游引用损坏。品牌扫描须区分业务 UI 和许可声明。对未授权素材必须从构建产物、下载 manifest、缓存初始化与 CDN fallback 中移除，而不是仅隐藏 UI。保留合法版权/许可声明及对应源码入口。

完成 E1 后重新构建安装，确认与 openGym 原版可以独立安装，所有外链与更新渠道属于 Winonela。

5. 内容导入和开放动作（E2）

5.1 导入策略

先获取真实 Winonela 动作视频列表及已有跟练视频。以 CSV/JSON 人工整理，编写一次性可重复执行的 importer 转换为选定 tag 的真实 catalogue schema。优先适配现有字段，只有缺少媒体 URL、来源或器械类别时才扩展。不要创建第二套相互冲突的动作数据库。

建议输入清单（以下只是格式样例，不代表已存在素材；示例 URL 不得发布）：

{
  "schemaVersion": 1,
  "contentVersion": "mvp-001",
  "exercises": [
    {
      "id": "wn-reformer-001",
      "title": "Glute Bridge",
      "equipment": ["winonela-reformer"],
      "muscleGroups": ["glutes", "core"],
      "instructions": "REPLACE_WITH_REVIEWED_INSTRUCTIONS",
      "defaultDurationSec": 45,
      "media": [{"kind": "tutorial", "url": "https://example.invalid/tutorial.mp4"}],
      "reviewStatus": "draft"
    }
  ]
}

目录适配：设备类建议 winonela-reformer / other-reformer / mat / none / other，映射至上游已有枚举，不随意破坏原字段。官方计划仅引用已发布、真实可用动作 ID。稳定 ID 不随标题改动；重复导入不生成重复记录；删除官方动作前校验历史/个人计划引用，必要时保留停用记录。原始媒体不与代码同仓公开，按独立素材权利维护。

导入校验：唯一ID、名称非空、合法类型/时长、URL HTTPS、可访问性、审核状态、计划引用、媒体目录无受限文件。先用 3–5 个真实动作跑通构建、展示、训练、历史；再批量导入其余内容。脚本、源清单及版本可追踪，不手工改生成文件。

5.2 用户自定义动作和外链

复用现有 custom exercise 创建/编辑/删除与计划选择器。新增可选 tutorialUrl（如已有字段则复用）和必要来源标签；不要求用户填写所有专业字段，动作名必填。接受合法 HTTPS 链接，禁止 javascript/file/data 等协议；优先允许已支持的教学平台，其他 HTTPS 链接明确提示外部来源并使用系统浏览器；不执行页面脚本或抓取文件。不在 API 服务端直接获取任意 URL，避免 SSRF；MVP 无需 YouTube Data API、OAuth 或下载器。外链打不开不阻止文字/计时训练；返回时保留训练状态。默认只存私人动作，不公开分发。

P0.1 可按平台支持评估嵌入播放器、分享扩展、预览和自有视频缓存；YouTube/外部教学链接是参考内容，不作为无干扰自动跟练的可靠媒体。先实现已有自有视频的直接播放或系统播放器入口，并可打开完整教学视频；不以视频播放代替训练记录确认。

5.3 官方计划

通过上游 Routine/Programme schema 创建默认官方模板。最少3套可执行、已审核模板作为 P0 建议门槛；启动时只在首次安装初始化默认计划，更新不覆盖个人计划。官方模板复制时生成独立个人 ID。28-Day Challenge 优先直接使用上游周期计划能力，填 28 个日程，目标每个15分钟含过渡，允许重复模板；不需要新建挑战后端。若上游不能表示挑战日状态或计划未审核，P0 隐藏该入口，P0.1 小范围扩展。

6. 训练执行最小改造（E3）

原则：不为实现理想中的自动跟练重写 openGym 的整个训练引擎。先用 timed set / rest timer 等实际可用能力完成 Reformer 流程，默认展示时长/次数而非重量；训练时提供动作说明/视频按钮。保留手动完成及下一动作；如上游已有自动切换功能且验证可靠，则复用。没有该能力时先发布可靠手动模式，再做 P0.1。

场景

P0 行为

开始官方/个人计划

复用现有 start routine、会话 ID 和计时

动作中

显示动作名、目标时间/次数、演示入口、完成状态

器械/左右侧转换

明确准备提示；由用户确认下一步

暂停/离开 App

保持上游状态；实测后规定后台无法保证时自动暂停

媒体失败

显示重试、说明或返回；不将缓冲当有效动作时间

结束

复用历史写入，完整/部分完成区分，防重复提交

完整跟练视频

独立视频入口；用户确认完成和实际时长，若上游支持手动补录则复用，不伪造分动作明细

P0 不引入后台常驻计时服务或复杂视频拼接。P0.1 如果现有计时不能支持连贯跟练，再新增独立小型状态机：Preparing → Active → Rest/Setup → Next → Completed；Paused/EndedPartial 可从各活跃状态进入。时间采用单调时钟与持久 checkpoint；语音按 step/cue 去重；暂停、加载失败、器械调整不记有效训练，不能自动把跳过动作算完成。先用自有短循环视频、语音、本地计时和自动切换完成一个真实计划，然后逐步覆盖全部内容。

7. 本地数据与后续账号（E4 / P1）

P0：保留上游 local-first store、历史记录、备份/导出、单位及版本迁移机制，验证新安装、杀进程、重启、应用升级及恢复。不要修改存储 key 或数据版本而不写迁移。官方内容与个人数据分别更新；媒体删除不得删除历史。健康/照片默认私密、本地可选，未测试的照片模块隐藏。设置页明确本地数据未自动云同步，用户卸载可能丢失未备份记录。旧 Web 继续提供原本账号/订单号服务，不互通不宣称互通。

P1：优先审计现有 Winonela/Winrolar Web 认证、数据结构与 API，再复用已有品牌身份服务。确有需要时部署上游 Node API 并适配认证与存储，使用独立 Winonela 域名和用户隔离；评估 JSON profile/rev 同步能否满足规模，再决定 PostgreSQL，而不是提前重写。

建议逻辑实体：users/identities、equipment/order_claims、legacy_migration_jobs、profile_revisions、workout_sessions、body_metrics、private_photos、entitlements。仅是后续设计，不作为 P0 schema。保留 sessionId、legacyRecordId 和设备 ID 去重；同一用户多设备冲突必须测试；一个账号可以关联两个品牌和多个订单。验证身份归属后才迁移旧站数据，订单号不是私人数据认证凭证；旧站备份、字段映射、确认范围、幂等、失败重试、灰度及回滚。手机凭证使用 Keychain/Keystore 安全存储；实现注销、删除、导出及离线重连防止复活删除数据。Guest 免费训练不依赖登录。

8. Apple Watch / Health（E5 可选）

复用原生 Swift/watchOS、WatchConnectivity 和 HealthKit 机制（具体类名以锁定源码为准）。P0 只保留可在真实 Winonela 签名、包名和 Reformer timed workout 上通过的功能；无法验证就将 Watch 扩展/健康入口从首发配置隐藏或移除，不影响手机训练。健康权限按需，拒绝仍能正常训练。

P1 验收：手机开始训练后 Watch 显示动作名、时间、心率，可暂停/继续/跳过，断连后恢复状态；会话 ID 唯一、单一权威控制端、命令 ID/seq 去重，避免两端同时保存 HealthKit。Android 的 Health Connect 可按上游稳定程度复用，Wear OS/Garmin 不要求首发。独立手表模式后续再评估。

9. 运营测量、外部链接与发布

产品介绍只需一页或设置入口，配置正确 Amazon ASIN/品牌官网和支持地址（正式链接由品牌方提供）；不实现商品 API、购物车、实物支付、订单、库存或物流。链接仅在用户主动访问时展示，不能中断训练。建议可选匿名事件统计：first_open、workout_started/completed/partial、media_error、equipment_link_clicked，最小字段 eventId、时间、客户端版本、非敏感来源/计划ID；不要上传体重、围度、照片、订单号、完整教学链接或健康信息。若统计服务不能及时接入，先用自愿内测反馈与本地导出汇总；明确这不等同全量活跃率。

发行准备：使用独立开发者账户/签名，按锁定版本项目脚本生成 Web build 并同步 Capacitor，Xcode Archive/TestFlight；Android Gradle 生成签名 AAB 并使用 Play 测试渠道。脚本、SDK、最低系统、目标 SDK、测试人数及天数、健康声明和商店条款按实际发布时核验。无需同步发布，两端分别通过就分别提交。关闭原项目更新服务器及自托管入口；配置隐私/支持页、内容与健康说明、商店截图、审核流程无需 Amazon 订单；若启用账号需相应注销能力。不可把测试 APK 当成 Google Play 已上架。

发布许可：openGym NOTICE 公开包含 AGPL §7 的 App Store / Google Play 附加许可，需核对选定 tag 及衍生发行是否适用、对应源码发布方式与第三方组件要求；不因换 Logo 而移除必要声明。Gym Visual 等独立受限资源不进入 Winonela 发行包。此项是简短的发布检查，不扩张产品研发范围。

10. Agent 可执行工作单（按依赖顺序）

每项独立提交、可回滚，完成验收再进入下一项。不得默认大规模重构；若发现某项依赖超出 P0，先记录并使用最简可运行降级方案。以下 ID 是任务号，不代表仓库现有 issue。

ID

工作

交付 / 完成定义

依赖

T00

阅读两份 v2.0、锁定 tag/SHA、核对目录与脚本、原版构建

基线报告、两端实际运行记录、复用矩阵

无

T01

建立品牌 config、独立包名、图标、主题与文案

品牌安装包、配置清单、许可保留

T00

T02

裁剪无关入口、受限动作资源与上游更新

功能开关、构建产物扫描

T01

T03

导入3–5个实际自有动作、已有教学视频

可重复导入脚本、清单校验、真机查看

T02

T04

自定义动作、外链、器械映射

可创建/修改/保存/选入计划，外链异常不崩溃

T03

T05

官方模板及用户编排

至少3套已审核可练模板，复制/编辑/再次训练

T03,T04

T06

计时/休息/记录与跟练视频

真机端到端完成训练，暂停/退出/重复点击正确

T05

T07

保留历史、统计、可用身体记录、导出

重启/升级不丢数据，私人数据可管理

T06

T08

产品链接/支持/设置及可选测量

跳转正确，无站内交易；反馈路径

T01,T06

T09

Watch/健康实测（可选）

通过则纳入，失败则关闭首发入口

T06

T10

双端实机回归、签名、发行材料

无严重问题，TestFlight/AAB测试产物

T07,T08

T11

商店提交

满足当时要求；记录审核状态/问题

T10,发行检查

T12

P0.1 挑战、连续自动跟练

28天内容与进度；视频/语音/切换独立验收

T11或可独立提前

T13

P1 账号/迁移/同步、健康和饮食

单独评审与测试

真实需求验证

建议 Agent 每轮输出：修改路径、实际命令、测试结果、失败项及阻塞；不宣称未实际运行的测试已通过。可维护 docs/MVP_CHECKLIST.md（建议新建）逐项关联 PRD M01–M14 和任务 T00–T11。保留 upstream remote，后续升级通过小型差异补丁、测试与版本记录。

11. MVP 测试矩阵与放行条件

测试

预期

新装首次启动

无订单/账号，进入可训练内容；没有隐藏服务器配对障碍

自有动作与外链

真视频能播；坏链接可返回；不执行危险 URL；无默认受限媒体

自定义动作/计划

添加、排序、编辑、复制、删除，重新启动后仍在

训练

计时/次数/休息、暂停、退出、下一步；实际完成保存一次，部分完成如实记录

系统中断

网络断开、后台、来电、杀进程、媒体错误；恢复或明确暂停，不虚构时长

历史与数据

本地重启/升级/备份恢复、用户删除，历史引用不因目录更新损坏

品牌

App/图标/启动/通知/商店资源正确；开源声明可访问；购买/支持链接正确

真机

iOS/Android 至少各一台真实设备；安全区域、字体、触控、视频、权限拒绝

可选 Watch

独立签名、权限、断连、重复写入；失败不进入首发

发行包

无上游受限资源、无密钥/私密数据、隐私和支持资料完备

阻塞缺陷：启动失败、无法训练、计时/记录明显错误、数据丢失、私人数据暴露、错误购买入口、发行授权未解决。P0.1 功能缺失不是阻塞，只要入口隐藏且宣传不误导。P0 的交付是可提交的稳定 App 与测试记录，不是保证审核通过或保证上市日期。

12. 未来迭代的边界

P0.1 在复用架构内增加挑战进度、自动跟练（不重做全 App）。P1 依据现有 Web 实际 schema 做品牌账号、订单关联、多端同步；饮食先手工记录，不上完整数据库/AI。P2 才开放计划分享及社群、打卡、参与度榜单，需内容治理。P3 才设计高级数字权益与支付（按真实付费需求）。App 永远不做实物商城；不将健康数据用于商业定向。无需预建所有后续 API/数据库，只保持动作/计划/会话 ID 和品牌配置可扩展。

13. 依赖缺口、来源与状态

尚未获得实际 Winonela 视频清单、品牌源文件、开发者账户、旧站源码与 schema；未实际 clone/编译/测试 openGym、未锁定 commit、未提交代码或发布 App。文件中的 schema、配置、包名及任务为设计，不能当作现存实现。候选路径来源为 v1.0 及公开文档，开发者须按选定 tag 核实。若无法使用源文件/视频，可用明确标记的开发占位符内测，不进入正式发布包。

2026-12-03 核对来源：

https://github.com/DuarteSantos8/openGym （README/功能）

https://github.com/DuarteSantos8/openGym/releases （选择稳定版本）

https://github.com/DuarteSantos8/openGym/blob/main/docs/ARCHITECTURE.md

https://github.com/DuarteSantos8/openGym/blob/main/docs/MOBILE.md

https://github.com/DuarteSantos8/openGym/blob/main/NOTICE.md （额外发行许可/独立素材条款）

https://developer.apple.com/app-store/review/guidelines/ （提交前复核）

https://support.google.com/googleplay/android-developer/answer/14738291 （健康声明，提交前复核）

v1.0 作为远期技术细节参考；其自建 CMS、完整引擎、云数据库、账号迁移和商城不再是 MVP 发布条件。范围冲突以 v2.0 为准。
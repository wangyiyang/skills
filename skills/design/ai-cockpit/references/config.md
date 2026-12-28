# 配置口径

从 `config/example.json` 改起。数量、字数和取值范围由构建时的校验把关，会一次列出全部问题；这里只写校验看不出来的含义。

合计、占比、排名、告警数都由页面算出，不用填。

## 容易填错的三处

- `items` 的单位是**万条**，`todayItems` 的单位是**条**。
- `trend` 里的 `gb` 是该时段**新增量**，`items` 是期末**累计总量**（万条）。最后一天的 `gb` 应等于各单位 `todayGb` 之和，最后一点的 `items` 应等于各单位 `items` 之和。
- 技能的 `calls` 在 v3 显示为「总调用」，在 v5、v6 显示为「今日调用」，按所选档位提供对应口径的数。

## 必填

| 字段 | 含义 |
| --- | --- |
| `brand.company`、`title` | 公司名、页面标题，照常用中文 |
| `brand.topic` | 主视觉大字 |
| `staff` | 数字员工：`total` 总数，`online` 在线数，`tasks` 今日任务数 |
| `bots` | 一到两类机器人：`runs` 是今日执行次数 |
| `groups[].skills[]` | `status`：`ok` 正常、`busy` 高负载、`warn` 告警；`qps` 每秒请求数；`rate` 成功率 %；`ms` 平均响应毫秒；`summary` 一句话说明当前情况，告警时写原因 |
| `units[]` | 知识库里的单位：`gb` 容量，`docs` 文档份数 |

`short` 是画面空间紧时用的简称，名称本身很短时可以省略。

## 选填

| 字段 | 含义 |
| --- | --- |
| `brand.logo` | 徽标文件，路径相对配置文件。没填时是占位图形，正式汇报前换掉 |
| `demo.badge` | 标题旁的标记，默认「演示数据」。用真实数据时改成数据日期或密级 |
| `demo.time` | 页面时钟从这一刻走起；没填就用电脑当前时间 |
| `location` | 仅 v6：按这里的经纬度和时区计算日照，默认北京 |
| `skills[].id` | 技能编号，`activity` 和 `cases` 靠它引用。没填时按顺序编为 S01、S02… |
| `skills[].owner` | 负责部门 |
| `skills[].sources` | 调用来源占比，依次是数字员工、机器人、人工 |
| `skills[].question`、`advice` | 仅 v6：这项技能要领导拍板的问题和建议。案例里已经写了同一技能时，以案例为准 |
| `units[].category` | 单位分类，用来筛选 |
| `units[].mix` | 该单位在各维度的占比，顺序与 `dimensions` 的 `labels` 一致。没填时显示全部单位的分布并注明「全部单位」 |
| `units[].samples` | 代表文档：`tier` 级别，`cites` 引用次数 |
| `dimensions` | 分布维度：`domain` 业务领域、`usage` 文档用途、`format` 文件类型。`share` 是全部单位的占比 |
| `trend` | `days` 按天、`months` 按月，可以只填一种 |
| `activity` | 最近动态：`actor` 执行者，`seconds` 耗时。没填时用各技能的负责部门和平均耗时代替 |
| `cases` | 给领导看的结论：`result` 是结果，`question` 和 `advice` 是需要拍板的问题与建议，`note` 是补充说明。没填时取前 4 项技能的 `summary`，按告警、高负载、调用量排序 |
| `floors` | 仅 v3：`staff`、`bots` 两栋楼，楼层自上而下。`bots` 只放第一类机器人；`tag` 是岗位简称；`metric` 原样显示，如 `1.2 秒`、`86 单` |

`metrics` 是一组单独的指标，有哪项填哪项：

| 字段 | 含义 | 字段 | 含义 |
| --- | --- | --- | --- |
| `savedDays` | 替代人工，人日 | `growth` | 知识库容量较上月增长 % |
| `closure` | 无需人工介入就完成的任务占比 % | `indexed` | 已完成向量化的占比 % |
| `gpu` | GPU 负载 % | `recall` | 检索召回率 % |
| `tokens` | 每秒生成的 token 数，写成 `42.8k` | `searchP95` | 95% 的检索在多少毫秒内完成 |
| `catalogs` | 一级目录数 | `tiers` | 治理分级，如「三级」 |

# 晓枫 ERP

> 一体化企业资源计划 · 数据库版  
> 原生 HTML / CSS / JavaScript + Java API + MySQL 8

![工作台](screenshots/dashboard.png)

## 项目简介

晓枫 ERP 是一个面向中小企业业务场景的轻量级 ERP 原型与课程设计项目，覆盖工作台、销售、采购、库存、生产、财务会计、人事工资、考勤、协同办公、报表中心、基础资料和系统设置 12 个模块。

当前版本已经完成数据库化改造：

- 前端继续使用整账套数据模型，页面与业务规则基本保持原有实现；
- Java 后端通过 `/api/bootstrap` 读取、`/api/state` 保存；
- 业务数据落在 MySQL 8 的 **43 张关系表**中：**7 张账号/元数据表 + 36 张业务表**；
- 数据库包含 **82 个外键**、**0 个 JSON 列**；
- 原来存放在 `company_state` 中的账套 JSON 已迁移并删除。

系统支持角色与模块权限、岗位画像工作台、员工工号登录、销售/采购/库存/生产业务链、自动记账、考勤、审批、公告、任务、日程和报表等功能。

## 快速开始

### 1. 环境要求

- JDK 11 或更高版本
- MySQL 8.0
- Windows：可直接使用 `启动晓枫ERP.bat`
- 其他系统：使用命令行启动（见下文）

依赖的 Java 库已放在 `lib/` 中，包括 HikariCP、MySQL Connector/J、Jackson 和 SLF4J。

### 2. 初始化数据库

使用 MySQL root 账号执行建库脚本：

```bash
mysql -u root -p < database/schema.sql
```

然后修改 `database/create-app-user.sql` 中的 `your_password`，再执行一次，创建只具备业务库 DML 权限的应用账号：

```bash
mysql -u root -p < database/create-app-user.sql
```

`schema.sql` 会创建 `xiaofeng_erp` 数据库和 43 张表。`create-app-user.sql` 只授予 `SELECT / INSERT / UPDATE / DELETE` 权限，不授予建库、删库和建表权限。

### 3. 配置数据库连接

复制示例配置并填写本地数据库密码：

```bash
copy db.properties.example db.properties
```

`db.properties` 示例：

```properties
jdbc.url=jdbc:mysql://127.0.0.1:3306/xiaofeng_erp?useSSL=false&serverTimezone=Asia/Shanghai&characterEncoding=utf8&allowPublicKeyRetrieval=true
jdbc.user=xf_erp
jdbc.password=change_me
```

也可以使用环境变量覆盖：

- `ERP_DB_URL`
- `ERP_DB_USER`
- `ERP_DB_PASSWORD`

`db.properties` 已加入 `.gitignore`，不要把真实数据库密码提交到仓库。

### 4. 启动系统

Windows 下直接双击：

```bat
启动晓枫ERP.bat
```

脚本会自动编译 `src/main/java/com/xiaofeng/erp/*.java`，启动 Java 后端，并打开：

```text
http://127.0.0.1:8089/?demo=1
```

也可以手动编译和启动：

```bash
javac --release 11 -encoding UTF-8 -cp "lib/*" -d out/production/xiaofeng-erp-new src/main/java/com/xiaofeng/erp/*.java
java -Dfile.encoding=UTF-8 -cp "out/production/xiaofeng-erp-new;lib/*" com.xiaofeng.erp.ErpServer 8089
```

首次启动时，系统会创建默认角色和默认账号；首次打开演示账套时会生成演示数据。登录后可以通过 `系统设置 → 数据备份` 导出/导入账套 JSON，也可以导入旧版浏览器数据。

### 演示账号

| 账号 | 密码 | 角色 |
|---|---|---|
| admin | 123456 | 系统管理员 |
| sales | 123456 | 销售经理 |
| warehouse | 123456 | 仓储主管 |
| finance | 123456 | 财务主管 |
| hr | 123456 | 人事行政 |

登录支持账号或员工工号，密码使用 PBKDF2 哈希保存，登录成功后使用 HttpOnly Cookie 会话。

## 技术架构

```text
浏览器（原生 HTML/CSS/JS）
        │
        │ api.js 同步 XMLHttpRequest
        ▼
Java HttpServer
        │
        ├─ ApiHandler：登录、会话、/api/bootstrap、/api/state
        ├─ MetaRepository：公司、用户、角色、role_modules、会话、审计
        └─ BusinessRepository：43 张业务表的读取、拆分和事务保存
        │
        ▼
MySQL 8
43 张关系表 / 82 个外键 / 0 个 JSON 列
```

### 数据读写流程

1. 浏览器登录后请求 `GET /api/bootstrap`；
2. `BusinessRepository.loadAllCompanyData` 从 43 张关系表重建当前公司账套数据；
3. 前端在 `Store.data` 中继续按原有业务逻辑处理；
4. `Store.save()` 请求 `POST /api/state`；
5. `BusinessRepository.replaceCompanyData` 按主外键依赖顺序在一个事务中重写业务表，并写审计日志；
6. 请求失败时整笔事务回滚。

> 浏览器和 API 之间仍然传递账套 JSON，但 JSON 只是传输格式和前端内存模型；MySQL 中业务数据全部落在关系表中，`information_schema` 查询到的 JSON 列为 0。

## 数据库设计

详细说明见 [docs/数据库设计.md](docs/数据库设计.md)。

### 表分组

**账号/元数据表（7 张）**

`companies`、`company_settings`、`roles`、`role_modules`、`users`、`sessions`、`audit_log`

**业务表（36 张）**

主数据：`accounts`、`customers`、`suppliers`、`products`、`warehouses`、`departments`、`positions`、`employees`

单据与明细：`quotes` / `quote_items`、`sales_orders` / `sales_order_items`、`purchase_orders` / `purchase_order_items`、`journals` / `journal_lines`、`boms` / `bom_items`、`production_orders` / `production_order_materials`、`transfers` / `transfer_items`、`stock_counts` / `stock_count_items`

库存与资金：`stock_movements`、`payments`、`expenses`、`payrolls`、`attendance`

协同与日志：`approvals`、`announcements`、`tasks`、`events`、`after_sales`、`operation_logs`、`document_counters`

### 关键设计

- 所有业务表使用 `company_id` 做公司隔离；
- 主从表使用 `(company_id, parent_id, line_no)` 关联并保留明细顺序；
- 各业务表保留 `sort_order`，读取时还原前端数组顺序；
- 部门、岗位使用 `sort_no` 保存业务排序；
- 金额使用 `DECIMAL(18,2)`，数量和单位成本使用 `DECIMAL(18,4)`；
- 员工表通过 `department_id`、`position_id` 关联，部门名称、岗位名称在读取时派生；
- 用户引用通过外键关联 `users`，删除用户时相关引用置空；
- 报价与销售订单存在循环外键，采用“先插入空引用、再回写”的两阶段处理；
- 整账套保存使用事务，失败回滚。

数据库结构文件：

- [database/schema.sql](database/schema.sql)
- [database/create-app-user.sql](database/create-app-user.sql)

## 功能概览

- **工作台**：按岗位画像、工作台模板和数据范围展示不同首页。
- **销售管理**：报价、销售订单、确认、发货、收款、售后。
- **采购管理**：采购订单、确认、入库、付款。
- **库存管理**：库存总览、出入库流水、调拨、盘点、低库存预警。
- **生产管理**：BOM、生产工单、领料、完工、生产成本。
- **财务会计**：凭证、总账、应收应付、利润表、资产负债表。
- **人事工资**：员工档案、部门、岗位、工资、员工登录账号。
- **考勤**：员工自助查看；授权岗位维护全员记录。
- **协同办公**：审批、公告、任务、日程。
- **报表中心**：经营指标、趋势和排行。
- **基础资料**：客户、供应商、商品、仓库。
- **系统设置**：公司账套、用户、角色、权限、数据备份。

## 测试

### 数据层

```bash
node tests/store-test.js
```

当前测试集包含 **1,195 条断言**，覆盖金额、库存、凭证平衡、权限、组织架构、员工账号、工作台、业务状态流转和通知等。

### 界面层

先启动后端，然后打开：

```text
http://127.0.0.1:8089/tests/ui-test.html?demo=1
```

页面会自动运行 **20 组**无头浏览器测试。注意：测试会清除当前浏览器里该站点的数据，请使用独立浏览器配置文件或先备份。

真实后端模式：

```text
http://127.0.0.1:8089/tests/ui-test.html?remote=1&demo=1
```

该模式会修改数据库，建议在独立测试库上运行。

### 数据库联动

启动后端后访问：

```text
http://127.0.0.1:8089/tests/remote-test.html
```

覆盖登录、保存、客户增删、密码哈希、改密、员工工号登录等 **17 项数据库联动测试**。该页面会读写数据库，请勿直接对生产数据库运行。

### 验证结果

- 数据测试：**1,195 条断言通过**
- 界面测试：**20 / 20 通过**
- 数据库联动：**17 / 17 通过**
- 全新空库按 `schema.sql` 建表：**43 张表、82 个外键、0 个 JSON 列**

## 项目结构

```text
xiaofeng-erp/
├─ assets/                 站点图标
├─ css/app.css             全站样式
├─ database/
│  ├─ schema.sql           43 张表的 MySQL 结构
│  └─ create-app-user.sql  应用数据库账号脚本
├─ docs/                   功能分析、代码分析和数据库设计
├─ js/                     前端数据层、页面、API 适配、工具与图表
├─ lib/                    Java 运行依赖
├─ screenshots/            界面截图
├─ src/main/java/com/xiaofeng/erp/
│  ├─ ApiHandler.java      登录和 API 路由
│  ├─ BusinessRepository.java  业务表双向映射与事务保存
│  ├─ MetaRepository.java  公司/用户/角色/会话/审计
│  ├─ Database.java        HikariCP 和数据库初始化
│  └─ ErpServer.java       本地服务入口
├─ tests/                  数据、界面和数据库联动测试
├─ index.html
├─ 启动晓枫ERP.bat
├─ db.properties.example
└─ README.md
```

## 文档

- [数据库设计](docs/数据库设计.md)：43 张表、主从关系、事务、循环外键和数据迁移
- [功能分析与分类](docs/功能分析与分类.md)：业务域、流程和功能边界
- [代码分析](docs/代码分析.md)：前端模块、数据模型和业务逻辑分析

`docs/` 下的前两份文档为早期前端分析资料，数据库实现以 `README.md`、`docs/数据库设计.md` 和 `database/schema.sql` 为准。

## 当前边界与后续方向

当前版本定位为**课程设计 / 原型验证**，不是直接可上线的生产系统。主要边界包括：

- 前端仍按整账套快照同步，尚未拆成按模块的 REST API；
- 服务端细粒度模块权限、操作权限和乐观锁并发控制尚未实现；
- 多人同时编辑采用后保存覆盖先保存的简化策略；
- 仓库作业、批次效期、质检、完整审批流、移动端和 BI 等生产能力尚未展开。

后续优先方向：

1. 为 43 张表提供模块级 REST API 和服务端权限校验；
2. 增加单据版本号，处理多人并发编辑；
3. 完善 WMS、质检、批次、移动端和经营分析；
4. 增加数据库备份、监控、CI/CD 和部署说明。

## 说明

- 仓库不包含 `db.properties` 里的数据库密码；
- 演示数据中的公司、客户、供应商、商品和人员均为虚构示例；
- 本项目主要用于课程设计、功能演示和二次开发学习。

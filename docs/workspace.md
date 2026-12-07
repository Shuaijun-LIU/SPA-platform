# Student Personal Agent 实现与维护记录

SPA 是独立的学生工作区。数据由浏览器直接处理。账户和课程样例可以改成自己的长期本地记录。对话能读当前状态，也能在明确确认后写入待办。校园系统外部动作通过演示流程表示。

## 体验路径

1. 从首页点 Open workspace。Overview 列出下一批日程和需要处理的事项。点开待办，设置截止时间和优先级。Calendar 会显示未完成待办。点 Complete 后可到 Completed 筛选查找并恢复。
2. 在 Timetable 添加每周会重复的上课时间。同一天重叠的时段会在保存时提示。Calendar 汇集本周课程、个人事件、未完成的作业和待办、已报名社团活动。翻到所需的七天区间后，可以导出该区间的 .ics。
3. 在 Coursework 选择 Import Canvas calendar，从设备选择保存的 .ics 文件。导入结果显示新增、更新和跳过条数。可筛课、编辑标题及截止时间、查看课程链接、添加文本答复或本地附件。第一次打开示例时可直接试用样例课业。[Canvas 日历资料](https://community.canvaslms.com/html/assets/Canvas_Basics_Guide.pdf#page=109)
4. 在 Expenses 设定学期预算，建一条报销草稿，上传一个小额演示票据或登记票据编号，完成模拟审核、批准和付款。记录状态会更新预算汇总，并通过演示收件箱发送可打开原单的通知。
5. 从 Inbox 打开状态通知，点击 Create follow-up task。待办编辑页会带上邮件主题。草稿、已发送和归档可切换，可用邮件正文、标题和地址搜索。
6. 在 Clubs 添加一项活动并 RSVP，它会立即进入日历。取消报名或退出后从日历移出。Notebook 支持按标题、课程或正文搜索，再打开编辑。
7. 在 Assistant 输入 `Add task: Email the project group`，确认后直接写入待办。输入 `Complete task: Email the project group` 后确认完成。输入 `Plan event: Team lunch` 会打开已填标题的新事件表单。简报、日程、邮件和报销查询读取同一份实时本地数据。
8. 在 Account 保存偏好并下载工作区 JSON。Restore backup 会校验备份并请求确认后替换本地工作区，备份中含本地小附件。

## 数据与范围

- 初始样例日期以首次运行或恢复样例时的本地日期为起点。每周课表是循环规则。Calendar 默认从今天向后显示七天，前一周与后一周各移动七天。
- Canvas 文件导入读取具有 UID 和 DTSTART 的普通 VEVENT，同 UID 再次导入会更新原条目并保留本地完成和提交记录。支持 UTC、设备本地时间和全天日期，导入的课程日期可手工改成作业。时区标注的本地时间、循环事件和取消事件在本版计入跳过项。去学校课程页、反馈和成绩的权限由学校系统管理。
- 提交材料、报销票据和本地作业附件每个最多 384 KB。附件存入当前浏览器并随备份导出。总工作区以 3.5 MB 文本为上限。下载的日历使用本地时间，不依赖服务器。
- 流程支持 Draft、Submitted、In review、Returned、Approved。报销可从 Approved 进入 Reimbursed。退回时填写说明，历史保留各次状态，开启活动通知时会进入模拟收件箱。预算扣减按已批准及已报销金额。
- 工作区使用项目专属 localStorage 键 `spa.workspace.v1`。静态站只提供页面和代码。模拟邮件、审核、付款和本地作业副本留在本机。用户主动打开课程网址时会进入第三方页面。
- 对话通过本地规则解析目前支持的命令，全名命中且唯一的任务才会进入完成确认。表单及各区可在任何时候独立打开，聊天历史随当前页面结束。

## 界面

首页保留浅灰首屏、白色介绍区、居中衬线标题、黑色主按钮和深色页脚。SPA 字标、平台标题和功能介绍构成首页内容。桌面用单列区域导航和一个主内容区，手机用可横向滚动的区域导航。状态、表单和操作使用统一正文字号，收起的流程历史按需展开。助手沿用原聊天的灰色气泡、发送图标和右侧建议栏。

## 验收与部署

仓库中 `site/` 是页面、样式、模块和种子数据。Python 3 构建脚本复制静态文件、附上许可证和版权声明，并可将页脚源码位置固定到当前 Git 提交。构建目标必须是空目录或新目录。

```sh
stage=$(mktemp -d)
python3 scripts/build.py "$stage/SPA-platform" --source-commit "$(git rev-parse HEAD)"
python3 -m http.server 8000 --bind 127.0.0.1 --directory "$stage"
```

另开本地终端，在有 Node、Playwright 和 Chromium 的环境执行如下验收。

```sh
node scripts/verify.cjs http://127.0.0.1:8000/SPA-platform/ /tmp/spa-screenshots
```

验收包括 Canvas 文件导入与更新、附件原文下载、预算扣减、邮件跟进、助手写入和状态恢复、正常与异常备份、手机布局和站内资源请求。将验收通过的产物发布到 `gh-pages` 根目录。源码分支是 `main`。回退使用 `gh-pages` 上对应发布提交的反向提交，保留发布历史。

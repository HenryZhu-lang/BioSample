# BioSample 生物医药实验室样本管理系统

中国药科大学《计算机网络》综合实践。自主开发，使用 AI 辅助编码、测试和整理文档。仅用于课程模拟数据，禁止录入真实患者资料。

## 运行与验证

- 本地使用 Python 3.11+，在本目录执行 python3 app.py --open 或在 Mac 双击 启动.command。首次初始化会显示 admin 随机密码，请妥善保存。注册账号只读。默认 SQLite 文件为 bio.db。
- 管理员可登记、修改、领用、归还、软删除，添加实验记录。工作台支持统计、组合检索、筛选导出和操作追溯。
- python3 -m unittest -v 在临时 SQLite 库执行五组测试。python3 preview.py 生成独立 BioSample.html，仅供离线演示，刷新会清除改动。
- MySQL 模式使用独立虚拟环境安装 requirements.txt。设置 DB_HOST、DB_PASSWORD，默认库 biosample、用户 bio、端口 13306，可用 DB_SOCKET 指定本机套接字。先运行 python setup_db.py，部署使用 Gunicorn 和 Nginx，见 [部署手册](ops/README.md)。
- 静态文件在 web，JSON 路由在 app.py，业务与权限在 service.py，事务和表结构在 database.py。生产日志由 BIO_LOG 指定目录，事件表另存账号、动作与关联编号。
- 在 dev 开发、测试后合并到 master 发布。提交前排除凭据、日志、数据库、备份和验收截图。

## 验证范围

2026 年 12 月 20 日在本机以 Chrome、Gunicorn 与隔离 MySQL 9.5 验证登录、登记、领还、实验记录、刷新、检索、CSV 与退出。在新库恢复并核对 users、samples、events 共 508 行，未复制会话。公网、TLS、阿里云网络、异机备份和定时任务须在目标环境另行验证。

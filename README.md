# 工业传送带 3D 数字孪生系统（白色皮带 + 固体污渍清洗）

基于 **Vite + React + TypeScript + Three.js** 构建的工业传送带 3D 交互数字孪生系统，包含：
- **白色食品级/洁净室 PU 传送带**：闭环上下直线段 + 两端包覆弧面，严格零打滑 UV 滚动与浅灰 TPU 防滑横条
- **固体黏附污渍模拟**：多形态不规则干结结块、油污晕圈与周边碎屑颗粒，牢固贴合皮带外表面并随皮带绕行上下两段与两端滚筒
- **上层视觉检测龙门架**：双侧补光 LED 灯条、三色状态信号灯塔与扫描光锥，检测到未清洗污渍时实时告警并锁定目标环
- **下部气刀剥离清洗设备**：水滴楔形铝风刀、碎屑集渣槽、透明 FRL 气动三联件与供气管路；开启气刀后将黏附污渍高速吹除剥离并伴随碎屑飞落
- **C 型槽钢机架与四组自适应贴地支腿**：支持 `[-18°, +18°]` 落差坡度调节、自动防穿地抬升与同心铰接托板随动
- **一键导出 `.glb` 3D 模型**（可直接导入 Blender）

## 目录结构

```text
.
├── index.html
├── package.json
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── vite.config.ts
└── src/
    ├── vite-env.d.ts
    ├── main.tsx
    ├── App.tsx
    ├── styles/
    │   └── app.css
    ├── components/
    │   ├── ConveyorViewport.tsx  # Three.js 场景渲染、相机预设与生命周期管理
    │   ├── ControlPanel.tsx      # 指标统计、运行控制、坡度、设备开关、视角与导出
    │   └── StatusBar.tsx         # 底部交互提示与运行状态栏
    └── three/
        ├── types.ts              # 领域模型、污渍与运动学类型定义
        ├── config.ts             # 传送带几何参数、视角按钮与初始状态
        ├── textures.ts           # 程序化白皮带、辊筒、油污晕圈、警示纹、压力表、HMI 贴图
        ├── geometry.ts           # 皮带包覆弧面与不规则固体污渍结块几何生成
        ├── buildConveyor.ts      # 12 组工业机械结构与附属设备建模
        ├── kinematics.ts         # 零打滑同步、污渍检测/剥离、碎屑粒子与坡度支腿联动
        └── exportGlb.ts          # GLTFExporter 导出 .glb
```

## 本地启动与构建

```bash
npm install
npm run dev        # 启动本地开发服务 (http://localhost:5173)
npm run typecheck  # TypeScript 类型检查
npm run build      # 类型检查并构建生产版本
npm run preview    # 预览生产构建产物
```

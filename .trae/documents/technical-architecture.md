## 1. 架构设计

```mermaid
graph TB
    subgraph "前端层"
        A["React SPA 应用"]
        A1["总览看板"]
        A2["模拟任务管理"]
        A3["实时监控"]
        A4["结果可视化"]
        A5["审批中心"]
        A6["预警中心"]
        A7["智能推荐"]
    end

    subgraph "数据与状态管理层"
        B["Zustand 全局状态"]
        B1["任务状态机"]
        B2["审批流状态"]
        B3["预警规则引擎"]
        B4["偏差追踪器"]
    end

    subgraph "模拟计算层（前端模拟）"
        C["群体平衡模型引擎"]
        C1["成核速率计算"]
        C2["晶体生长模型"]
        C3["团聚动力学"]
        C4["过饱和度求解器"]
    end

    subgraph "数据持久层"
        D["IndexedDB 本地存储"]
        D1["任务数据"]
        D2["模拟结果"]
        D3["审批记录"]
        D4["预警日志"]
        D5["历史配方库"]
    end

    A --> B
    B --> C
    B --> D
    C --> D
```

## 2. 技术说明

- **前端框架**：React@18 + TypeScript + Vite
- **初始化工具**：Vite（react-ts 模板）
- **样式方案**：Tailwind CSS@3 + CSS Variables（主题色）
- **图表库**：ECharts@5（折线图、柱状图、饼图、面积图）
- **PDF生成**：jsPDF + html2canvas
- **状态管理**：Zustand（轻量级全局状态管理）
- **路由**：React Router@6
- **后端**：无后端，全部前端模拟计算与本地存储
- **数据库**：IndexedDB（Dexie.js 封装）存储任务、结果、审批与预警数据

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| `/` | 总览看板，关键指标、趋势图、告警摘要 |
| `/tasks` | 模拟任务列表，筛选与搜索 |
| `/tasks/new` | 新建模拟任务，参数上传与校验 |
| `/tasks/:id` | 任务详情，状态时间线、实时监控、参数调整、审批流程 |
| `/tasks/:id/results` | 模拟结果，尺寸分布、晶型演变、收率报告 |
| `/recommendations` | 智能推荐，晶种添加量与温度程序推荐 |
| `/approvals` | 审批中心，待审批与审批历史 |
| `/warnings` | 预警中心，预警列表与连续偏差监控 |

## 4. 数据模型

### 4.1 数据模型定义

```mermaid
erDiagram
    User ||--o{ SimulationTask : creates
    User {
        string id PK
        string name
        string role
        string email
        datetime createdAt
    }

    SimulationTask ||--|| ParameterSet : has
    SimulationTask ||--o{ MonitoringData : generates
    SimulationTask ||--o{ Warning : triggers
    SimulationTask ||--o{ AdjustmentLog : records
    SimulationTask ||--o{ Approval : requires
    SimulationTask ||--|| SimulationResult : produces
    SimulationTask {
        string id PK
        string name
        string formulaId
        string status
        string creatorId FK
        datetime createdAt
        datetime updatedAt
        float purityDeviation
        int consecutiveDeviationCount
        boolean isPaused
    }

    ParameterSet {
        string id PK
        string taskId FK
        float crystallizerVolume
        float coolingRate
        float stirSpeed
        float seedAmount
        json solutionComposition
        json temperatureCurve
        float supersaturation
        boolean validationPassed
        json validationErrors
    }

    MonitoringData {
        string id PK
        string taskId FK
        float timestamp
        float supersaturation
        float temperature
        float crystalFormAlpha
        float crystalFormBeta
        float crystalFormGamma
    }

    SimulationResult {
        string id PK
        string taskId FK
        json sizeDistribution
        json crystalFormEvolution
        float yieldPrediction
        float crystalFormPurity
        json yieldReport
        datetime generatedAt
    }

    Warning {
        string id PK
        string taskId FK
        string type
        string severity
        string message
        float threshold
        float actualValue
        string status
        datetime triggeredAt
        datetime resolvedAt
        string resolverId FK
    }

    AdjustmentLog {
        string id PK
        string taskId FK
        string operatorId FK
        string parameter
        float oldValue
        float newValue
        string reason
        datetime adjustedAt
    }

    Approval {
        string id PK
        string taskId FK
        string approverId FK
        string level
        string result
        string comment
        datetime approvedAt
    }

    Formula {
        string id PK
        string name
        json composition
        int consecutiveDeviationCount
        boolean isPaused
        datetime pausedAt
    }

    Recommendation {
        string id PK
        string formulaId FK
        float seedAmount
        json temperatureProgram
        float score
        float historicalPurity
        float similarity
        datetime generatedAt
    }
```

### 4.2 数据定义语言

使用 Dexie.js 定义 IndexedDB Schema：

```typescript
// Dexie 数据库定义
class CrystallizationDB extends Dexie {
  users!: Table<User>;
  tasks!: Table<SimulationTask>;
  parameters!: Table<ParameterSet>;
  monitoring!: Table<MonitoringData>;
  results!: Table<SimulationResult>;
  warnings!: Table<Warning>;
  adjustments!: Table<AdjustmentLog>;
  approvals!: Table<Approval>;
  formulas!: Table<Formula>;
  recommendations!: Table<Recommendation>;

  constructor() {
    super('CrystallizationDB');
    this.version(1).stores({
      users: 'id, name, role, email',
      tasks: 'id, formulaId, status, creatorId, createdAt, isPaused',
      parameters: 'id, taskId',
      monitoring: 'id, taskId, timestamp',
      results: 'id, taskId',
      warnings: 'id, taskId, type, severity, status, triggeredAt',
      adjustments: 'id, taskId, operatorId, adjustedAt',
      approvals: 'id, taskId, approverId, level, result',
      formulas: 'id, name, isPaused',
      recommendations: 'id, formulaId, score'
    });
  }
}
```

## 5. 任务状态机设计

```mermaid
stateDiagram-v2
    [*] --> 待校验
    待校验 --> 参数解析 : 校验通过
    待校验 --> 异常回退 : 校验不通过
    参数解析 --> 群平衡计算 : 解析完成
    群平衡计算 --> 晶型预测 : 计算完成
    群平衡计算 --> 异常回退 : 计算异常
    晶型预测 --> 完成 : 预测成功
    晶型预测 --> 异常回退 : 预测异常
    异常回退 --> 待校验 : 修改后重新提交
    完成 --> 待研究员审批 : 提交审批
    待研究员审批 --> 待工艺经理审批 : 研究员通过
    待研究员审批 --> 异常回退 : 研究员退回
    待工艺经理审批 --> 已审批通过 : 工艺经理通过
    待工艺经理审批 --> 异常回退 : 工艺经理退回
    已审批通过 --> [*]
```

## 6. 关键算法模拟说明

由于为纯前端实现，模拟计算采用简化但合理的数学模型：

- **过饱和度计算**：S = C/C*，其中C为溶液浓度，C*为饱和浓度（通过温度曲线与Van't Hoff方程估算）
- **成核速率**：B = k_b * S^b * exp(-K_b / ln^2(S))，经典经典二次成核模型
- **晶体生长速率**：G = k_g * (S-1)^g，幂律生长模型
- **团聚核**：β_agg = k_agg * ε^0.5 * N^2，剪切诱导团聚
- **群体平衡方程**：采用矩方法求解，将PBE转化为常微分方程组
- **晶型含量预测**：基于各晶型生长速率比与温度的Arrhenius关系

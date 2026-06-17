import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCrystalStore } from '@/stores'
import { Upload, CheckCircle, XCircle, ArrowRight } from 'lucide-react'
import { validateParameters } from '@/engine'

interface FormData {
  name: string
  formulaId: string
  crystallizerVolume: number
  coolingRate: number
  stirSpeed: number
  seedAmount: number
  solutionComposition: Record<string, number>
  temperatureCurve: Array<{ time: number; temp: number }>
  supersaturation: number
}

const STEPS = ['基本信息', '参数输入', '文件上传', '校验结果', '确认提交']

const DEFAULT_FORMULA_ID = ''

export default function NewTask() {
  const navigate = useNavigate()
  const { formulas, createTask } = useCrystalStore()
  const [currentStep, setCurrentStep] = useState(1)
  const [validationErrors, setValidationErrors] = useState<Array<{ field: string; message: string; suggestedRange: [number, number] }>>([])
  const [validationPassed, setValidationPassed] = useState(false)

  const [formData, setFormData] = useState<FormData>({
    name: '',
    formulaId: DEFAULT_FORMULA_ID,
    crystallizerVolume: 2.0,
    coolingRate: 0.5,
    stirSpeed: 300,
    seedAmount: 1.0,
    solutionComposition: { solute: 0.1, solvent: 0.9 },
    temperatureCurve: [
      { time: 0, temp: 65 },
      { time: 30, temp: 50 },
      { time: 60, temp: 35 },
      { time: 90, temp: 25 },
      { time: 120, temp: 15 },
    ],
    supersaturation: 1.3,
  })

  const updateField = <K extends keyof FormData>(key: K, value: FormData[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
  }

  const selectedFormula = formulas.find((f) => f.id === formData.formulaId)

  const runValidation = () => {
    const result = validateParameters({
      taskId: '',
      crystallizerVolume: formData.crystallizerVolume,
      coolingRate: formData.coolingRate,
      stirSpeed: formData.stirSpeed,
      seedAmount: formData.seedAmount,
      solutionComposition: formData.solutionComposition,
      temperatureCurve: formData.temperatureCurve,
      supersaturation: formData.supersaturation,
    })
    setValidationErrors(result.errors)
    setValidationPassed(result.passed)
  }

  const nextStep = () => {
    if (currentStep === 3) {
      runValidation()
    }
    setCurrentStep((s) => Math.min(s + 1, 5))
  }

  const prevStep = () => {
    setCurrentStep((s) => Math.max(s - 1, 1))
  }

  const handleSubmit = async () => {
    if (!selectedFormula) return

    const currentUser = useCrystalStore.getState().currentUser
    const newTaskId = await createTask(
      {
        name: formData.name,
        formulaId: formData.formulaId,
        formulaName: selectedFormula.name,
        status: 'pending_validation',
        creatorId: currentUser.id,
        creatorName: currentUser.name,
        purityDeviation: 0,
      },
      {
        taskId: '',
        crystallizerVolume: formData.crystallizerVolume,
        coolingRate: formData.coolingRate,
        stirSpeed: formData.stirSpeed,
        seedAmount: formData.seedAmount,
        solutionComposition: formData.solutionComposition,
        temperatureCurve: formData.temperatureCurve,
        supersaturation: formData.supersaturation,
      },
    )
    navigate(`/tasks/${newTaskId}`)
  }

  const canProceed = () => {
    if (currentStep === 1) return formData.name.trim() !== '' && formData.formulaId !== ''
    if (currentStep === 2) return true
    if (currentStep === 3) return true
    if (currentStep === 4) return validationPassed
    return true
  }

  const renderStepIndicator = () => (
    <div className="flex items-center justify-center mb-8">
      {STEPS.map((label, i) => {
        const step = i + 1
        const isActive = step === currentStep
        const isCompleted = step < currentStep
        return (
          <div key={label} className="flex items-center">
            <div className="flex flex-col items-center">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors"
                style={{
                  backgroundColor: isActive || isCompleted ? 'var(--accent-blue)' : 'var(--bg-secondary)',
                  color: isActive || isCompleted ? '#fff' : 'var(--text-secondary)',
                  border: isActive ? '2px solid var(--accent-blue)' : '2px solid var(--border-color)',
                }}
              >
                {isCompleted ? '✓' : step}
              </div>
              <span
                className="mt-1 text-xs"
                style={{ color: isActive ? 'var(--accent-blue)' : 'var(--text-secondary)' }}
              >
                {label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className="w-12 h-0.5 mx-2"
                style={{
                  backgroundColor: isCompleted ? 'var(--accent-blue)' : 'var(--border-color)',
                }}
              />
            )}
          </div>
        )
      })}
    </div>
  )

  const renderStep1 = () => (
    <div className="space-y-5">
      <div>
        <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-primary)' }}>
          任务名称
        </label>
        <input
          type="text"
          value={formData.name}
          onChange={(e) => updateField('name', e.target.value)}
          placeholder="请输入任务名称"
          className="w-full px-4 py-2.5 rounded-lg text-sm outline-none"
          style={{
            backgroundColor: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-color)',
          }}
        />
      </div>
      <div>
        <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-primary)' }}>
          配方选择
        </label>
        <select
          value={formData.formulaId}
          onChange={(e) => updateField('formulaId', e.target.value)}
          className="w-full px-4 py-2.5 rounded-lg text-sm outline-none appearance-none cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-color)',
          }}
        >
          <option value="">请选择配方</option>
          {formulas.map((f) => (
            <option key={f.id} value={f.id} disabled={f.isPaused}>
              {f.name}{f.isPaused ? ' (已暂停)' : ''}
            </option>
          ))}
        </select>
      </div>
    </div>
  )

  const renderStep2 = () => {
    const fields: Array<{ key: keyof FormData; label: string; unit: string; step: number }> = [
      { key: 'crystallizerVolume', label: '结晶器体积', unit: 'L', step: 0.1 },
      { key: 'coolingRate', label: '降温速率', unit: '°C/min', step: 0.01 },
      { key: 'stirSpeed', label: '搅拌转速', unit: 'rpm', step: 10 },
      { key: 'seedAmount', label: '晶种添加量', unit: '%', step: 0.1 },
    ]

    return (
      <div className="grid grid-cols-2 gap-5">
        {fields.map(({ key, label, unit, step }) => (
          <div key={key}>
            <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-primary)' }}>
              {label}
              <span className="ml-1 text-xs" style={{ color: 'var(--text-secondary)' }}>({unit})</span>
            </label>
            <input
              type="number"
              value={formData[key] as number}
              onChange={(e) => updateField(key, parseFloat(e.target.value) || 0)}
              step={step}
              className="w-full px-4 py-2.5 rounded-lg text-sm outline-none font-mono"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-color)',
              }}
            />
          </div>
        ))}
      </div>
    )
  }

  const renderStep3 = () => {
    const uploadItems = [
      { label: '结晶器参数', desc: '上传结晶器几何参数与配置文件' },
      { label: '溶液组成', desc: '上传溶液各组分的浓度与比例数据' },
      { label: '温度曲线', desc: '上传降温程序的温度-时间曲线数据' },
    ]

    return (
      <div className="space-y-4">
        {uploadItems.map((item) => (
          <div
            key={item.label}
            className="flex flex-col items-center justify-center py-8 rounded-xl cursor-pointer transition-colors"
            style={{
              border: '2px dashed var(--border-color)',
              backgroundColor: 'var(--bg-secondary)',
            }}
          >
            <Upload size={24} style={{ color: 'var(--text-secondary)' }} />
            <p className="mt-2 text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              {item.label}
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
              {item.desc}
            </p>
            <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              拖拽文件到此处或点击上传
            </p>
          </div>
        ))}
      </div>
    )
  }

  const renderStep4 = () => {
    const checks = [
      { field: 'crystallizerVolume', label: '结晶器体积' },
      { field: 'coolingRate', label: '降温速率' },
      { field: 'stirSpeed', label: '搅拌转速' },
      { field: 'seedAmount', label: '晶种添加量' },
      { field: 'supersaturation', label: '过饱和度' },
    ]

    return (
      <div className="space-y-3">
        {checks.map(({ field, label }) => {
          const error = validationErrors.find((e) => e.field === field)
          const passed = !error
          return (
            <div
              key={field}
              className="flex items-center gap-3 px-4 py-3 rounded-lg"
              style={{ backgroundColor: 'var(--bg-secondary)' }}
            >
              {passed ? (
                <CheckCircle size={18} style={{ color: 'var(--accent-green)' }} />
              ) : (
                <XCircle size={18} style={{ color: 'var(--accent-red)' }} />
              )}
              <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                {label}
              </span>
              {error && (
                <span className="text-xs" style={{ color: 'var(--accent-red)' }}>
                  {error.message}
                </span>
              )}
            </div>
          )
        })}
        {validationErrors.length > 0 && (
          <div className="mt-4 px-4 py-3 rounded-lg" style={{ backgroundColor: 'rgba(239,68,68,0.1)', border: '1px solid var(--accent-red)' }}>
            <p className="text-sm font-medium" style={{ color: 'var(--accent-red)' }}>
              共 {validationErrors.length} 项参数校验未通过，请返回修改后重新校验
            </p>
          </div>
        )}
        {validationPassed && (
          <div className="mt-4 px-4 py-3 rounded-lg" style={{ backgroundColor: 'rgba(16,185,129,0.1)', border: '1px solid var(--accent-green)' }}>
            <p className="text-sm font-medium" style={{ color: 'var(--accent-green)' }}>
              所有参数校验通过，可以进行下一步
            </p>
          </div>
        )}
      </div>
    )
  }

  const renderStep5 = () => (
    <div className="space-y-4">
      <div className="px-4 py-3 rounded-lg" style={{ backgroundColor: 'var(--bg-secondary)' }}>
        <p className="text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>任务名称</p>
        <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{formData.name}</p>
      </div>
      <div className="px-4 py-3 rounded-lg" style={{ backgroundColor: 'var(--bg-secondary)' }}>
        <p className="text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>配方</p>
        <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>{selectedFormula?.name}</p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        {[
          { label: '结晶器体积', value: `${formData.crystallizerVolume} L` },
          { label: '降温速率', value: `${formData.coolingRate} °C/min` },
          { label: '搅拌转速', value: `${formData.stirSpeed} rpm` },
          { label: '晶种添加量', value: `${formData.seedAmount} %` },
        ].map(({ label, value }) => (
          <div key={label} className="px-4 py-3 rounded-lg" style={{ backgroundColor: 'var(--bg-secondary)' }}>
            <p className="text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>{label}</p>
            <p className="text-sm font-mono font-medium" style={{ color: 'var(--text-primary)' }}>{value}</p>
          </div>
        ))}
      </div>
      <div className="px-4 py-3 rounded-lg" style={{ backgroundColor: 'var(--bg-secondary)' }}>
        <p className="text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>温度曲线</p>
        <div className="flex gap-2 flex-wrap">
          {formData.temperatureCurve.map((pt) => (
            <span
              key={pt.time}
              className="px-2 py-1 rounded text-xs font-mono"
              style={{ backgroundColor: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}
            >
              {pt.time}min: {pt.temp}°C
            </span>
          ))}
        </div>
      </div>
    </div>
  )

  const renderStepContent = () => {
    switch (currentStep) {
      case 1: return renderStep1()
      case 2: return renderStep2()
      case 3: return renderStep3()
      case 4: return renderStep4()
      case 5: return renderStep5()
      default: return null
    }
  }

  return (
    <div className="animate-fade-in max-w-2xl mx-auto">
      <h1 className="text-2xl font-semibold mb-6" style={{ color: 'var(--text-primary)' }}>
        新建模拟任务
      </h1>

      {renderStepIndicator()}

      <div
        className="rounded-xl p-6"
        style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)' }}
      >
        {renderStepContent()}
      </div>

      <div className="flex items-center justify-between mt-6">
        <button
          onClick={prevStep}
          disabled={currentStep === 1}
          className="px-5 py-2.5 rounded-lg text-sm font-medium transition-opacity disabled:opacity-30"
          style={{
            backgroundColor: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border-color)',
          }}
        >
          上一步
        </button>
        {currentStep < 5 ? (
          <button
            onClick={nextStep}
            disabled={!canProceed()}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium text-white transition-opacity disabled:opacity-30"
            style={{ backgroundColor: 'var(--accent-blue)' }}
          >
            下一步
            <ArrowRight size={14} />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent-green)' }}
          >
            <CheckCircle size={14} />
            提交
          </button>
        )}
      </div>
    </div>
  )
}

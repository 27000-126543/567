import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCrystalStore } from '@/stores'
import { Upload, FileText, AlertCircle, CheckCircle, XCircle, ArrowRight } from 'lucide-react'
import { validateParameters } from '@/engine'
import {
  parseCrystallizerFile,
  parseSolutionFile,
  parseTemperatureFile,
  type FileParseResult,
  type ParsedCrystallizerParams,
  type ParsedSolutionComposition,
  type ParsedTemperatureCurve,
} from '@/utils/fileParser'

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

interface UploadedFileInfo {
  name: string
  size: number
  type: string
  uploaded: boolean
  parsed: boolean
  errors: string[]
  warnings: string[]
  missingFields: string[]
  keyFields: Record<string, string | number>
}

const STEPS = ['基本信息', '参数输入', '文件上传', '校验结果', '确认提交']

const DEFAULT_FORMULA_ID = ''

const createEmptyFileInfo = (): UploadedFileInfo => ({
  name: '',
  size: 0,
  type: '',
  uploaded: false,
  parsed: false,
  errors: [],
  warnings: [],
  missingFields: [],
  keyFields: {},
})

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function NewTask() {
  const navigate = useNavigate()
  const { formulas, createTask } = useCrystalStore()
  const [currentStep, setCurrentStep] = useState(1)
  const [validationErrors, setValidationErrors] = useState<Array<{ field: string; message: string; suggestedRange: [number, number] }>>([])
  const [validationPassed, setValidationPassed] = useState(false)

  const [crystallizerFile, setCrystallizerFile] = useState<UploadedFileInfo>(createEmptyFileInfo())
  const [solutionFile, setSolutionFile] = useState<UploadedFileInfo>(createEmptyFileInfo())
  const [temperatureFile, setTemperatureFile] = useState<UploadedFileInfo>(createEmptyFileInfo())

  const [crystallizerDragOver, setCrystallizerDragOver] = useState(false)
  const [solutionDragOver, setSolutionDragOver] = useState(false)
  const [temperatureDragOver, setTemperatureDragOver] = useState(false)

  const crystallizerInputRef = useRef<HTMLInputElement>(null)
  const solutionInputRef = useRef<HTMLInputElement>(null)
  const temperatureInputRef = useRef<HTMLInputElement>(null)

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

  const handleCrystallizerFile = async (file: File) => {
    const info: UploadedFileInfo = {
      name: file.name,
      size: file.size,
      type: file.type || file.name.split('.').pop() || '',
      uploaded: true,
      parsed: false,
      errors: [],
      warnings: [],
      missingFields: [],
      keyFields: {},
    }
    setCrystallizerFile(info)

    const result: FileParseResult<ParsedCrystallizerParams> = await parseCrystallizerFile(file)

    const keyFields: Record<string, string | number> = {}
    if (result.data) {
      if (result.data.volume !== undefined) keyFields['结晶器体积'] = `${result.data.volume} L`
      if (result.data.coolingRate !== undefined) keyFields['降温速率'] = `${result.data.coolingRate} °C/min`
      if (result.data.stirSpeed !== undefined) keyFields['搅拌转速'] = `${result.data.stirSpeed} rpm`
      if (result.data.seedAmount !== undefined) keyFields['晶种添加量'] = `${result.data.seedAmount} %`
      if (result.data.material) keyFields['材质'] = result.data.material
      if (result.data.jacketType) keyFields['夹套类型'] = result.data.jacketType
    }

    setCrystallizerFile({
      ...info,
      parsed: result.success,
      errors: result.errors,
      warnings: result.warnings,
      missingFields: result.missingFields,
      keyFields,
    })

    if (result.success && result.errors.length === 0 && result.missingFields.length === 0 && result.data) {
      setFormData((prev) => ({
        ...prev,
        crystallizerVolume: result.data?.volume ?? prev.crystallizerVolume,
        coolingRate: result.data?.coolingRate ?? prev.coolingRate,
        stirSpeed: result.data?.stirSpeed ?? prev.stirSpeed,
        seedAmount: result.data?.seedAmount ?? prev.seedAmount,
      }))
    }
  }

  const handleSolutionFile = async (file: File) => {
    const info: UploadedFileInfo = {
      name: file.name,
      size: file.size,
      type: file.type || file.name.split('.').pop() || '',
      uploaded: true,
      parsed: false,
      errors: [],
      warnings: [],
      missingFields: [],
      keyFields: {},
    }
    setSolutionFile(info)

    const result: FileParseResult<ParsedSolutionComposition> = await parseSolutionFile(file)

    const keyFields: Record<string, string | number> = {}
    if (result.data) {
      if (result.data.components.length > 0) {
        keyFields['组分数量'] = result.data.components.length
        const topComponents = result.data.components.slice(0, 3)
        topComponents.forEach((c, i) => {
          keyFields[`组分${i + 1}`] = `${c.name}: ${c.concentration}%`
        })
      }
      if (result.data.totalConcentration !== undefined) {
        keyFields['总浓度'] = `${result.data.totalConcentration.toFixed(2)}%`
      }
      if (result.data.supersaturation !== undefined) {
        keyFields['过饱和度'] = result.data.supersaturation
      }
    }

    setSolutionFile({
      ...info,
      parsed: result.success,
      errors: result.errors,
      warnings: result.warnings,
      missingFields: result.missingFields,
      keyFields,
    })

    if (result.success && result.errors.length === 0 && result.missingFields.length === 0 && result.data) {
      const composition: Record<string, number> = {}
      result.data.components.forEach((c) => {
        composition[c.name] = c.concentration
      })

      setFormData((prev) => ({
        ...prev,
        solutionComposition: Object.keys(composition).length > 0 ? composition : prev.solutionComposition,
        supersaturation: result.data?.supersaturation ?? prev.supersaturation,
      }))
    }
  }

  const handleTemperatureFile = async (file: File) => {
    const info: UploadedFileInfo = {
      name: file.name,
      size: file.size,
      type: file.type || file.name.split('.').pop() || '',
      uploaded: true,
      parsed: false,
      errors: [],
      warnings: [],
      missingFields: [],
      keyFields: {},
    }
    setTemperatureFile(info)

    const result: FileParseResult<ParsedTemperatureCurve> = await parseTemperatureFile(file)

    const keyFields: Record<string, string | number> = {}
    if (result.data) {
      keyFields['数据点数'] = result.data.points.length
      if (result.data.startTemp !== undefined) keyFields['起始温度'] = `${result.data.startTemp} °C`
      if (result.data.endTemp !== undefined) keyFields['结束温度'] = `${result.data.endTemp} °C`
      if (result.data.duration !== undefined) keyFields['总时长'] = `${result.data.duration} min`
      if (result.data.coolingRate !== undefined) keyFields['平均降温速率'] = `${result.data.coolingRate.toFixed(3)} °C/min`
    }

    setTemperatureFile({
      ...info,
      parsed: result.success,
      errors: result.errors,
      warnings: result.warnings,
      missingFields: result.missingFields,
      keyFields,
    })

    if (result.success && result.errors.length === 0 && result.missingFields.length === 0 && result.data && result.data.points.length > 0) {
      setFormData((prev) => ({
        ...prev,
        temperatureCurve: result.data?.points ?? prev.temperatureCurve,
      }))
    }
  }

  const handleDragOver = (e: React.DragEvent, setter: (v: boolean) => void) => {
    e.preventDefault()
    e.stopPropagation()
    setter(true)
  }

  const handleDragLeave = (e: React.DragEvent, setter: (v: boolean) => void) => {
    e.preventDefault()
    e.stopPropagation()
    setter(false)
  }

  const handleDrop = (e: React.DragEvent, setter: (v: boolean) => void, handler: (file: File) => void) => {
    e.preventDefault()
    e.stopPropagation()
    setter(false)
    const files = e.dataTransfer.files
    if (files.length > 0) {
      handler(files[0])
    }
  }

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>, handler: (file: File) => void) => {
    const files = e.target.files
    if (files && files.length > 0) {
      handler(files[0])
    }
    e.target.value = ''
  }

  const hasFileParseErrors = (): boolean => {
    return (
      (crystallizerFile.uploaded && (crystallizerFile.errors.length > 0 || crystallizerFile.missingFields.length > 0)) ||
      (solutionFile.uploaded && (solutionFile.errors.length > 0 || solutionFile.missingFields.length > 0)) ||
      (temperatureFile.uploaded && (temperatureFile.errors.length > 0 || temperatureFile.missingFields.length > 0))
    )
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
    if (currentStep === 4) return validationPassed && !hasFileParseErrors()
    return true
  }

  const renderUploadZone = (
    fileInfo: UploadedFileInfo,
    dragOver: boolean,
    inputRef: React.RefObject<HTMLInputElement>,
    onFileSelect: (file: File) => void,
    onDragOver: (e: React.DragEvent) => void,
    onDragLeave: (e: React.DragEvent) => void,
    onDrop: (e: React.DragEvent) => void,
    label: string,
    desc: string,
  ) => {
    return (
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className="flex flex-col py-6 px-4 rounded-xl cursor-pointer transition-all"
        style={{
          border: dragOver ? '2px solid var(--accent-blue)' : fileInfo.uploaded ? '2px solid var(--border-color)' : '2px dashed var(--border-color)',
          backgroundColor: dragOver ? 'rgba(59, 130, 246, 0.1)' : 'var(--bg-secondary)',
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".json,.csv"
          onChange={(e) => handleFileInputChange(e, onFileSelect)}
          className="hidden"
        />
        {!fileInfo.uploaded ? (
          <div className="flex flex-col items-center justify-center">
            <Upload size={24} style={{ color: 'var(--text-secondary)' }} />
            <p className="mt-2 text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
              {label}
            </p>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
              {desc}
            </p>
            <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              拖拽文件到此处或点击上传
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: 'var(--bg-tertiary)' }}
              >
                <FileText size={20} style={{ color: 'var(--accent-blue)' }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                  {fileInfo.name}
                </p>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {formatFileSize(fileInfo.size)}
                </p>
              </div>
              <div className="flex-shrink-0">
                {fileInfo.parsed ? (
                  <CheckCircle size={18} style={{ color: 'var(--accent-green)' }} />
                ) : (
                  <XCircle size={18} style={{ color: 'var(--accent-red)' }} />
                )}
              </div>
            </div>

            {Object.keys(fileInfo.keyFields).length > 0 && (
              <div
                className="grid grid-cols-2 gap-2 pt-3 border-t"
                style={{ borderColor: 'var(--border-color)' }}
              >
                {Object.entries(fileInfo.keyFields).map(([key, value]) => (
                  <div key={key} className="space-y-0.5">
                    <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {key}
                    </p>
                    <p className="text-sm font-medium font-mono" style={{ color: 'var(--text-primary)' }}>
                      {String(value)}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {fileInfo.errors.length > 0 && (
              <div className="space-y-1 pt-3 border-t" style={{ borderColor: 'var(--border-color)' }}>
                {fileInfo.errors.map((error, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <AlertCircle size={14} className="flex-shrink-0 mt-0.5" style={{ color: 'var(--accent-red)' }} />
                    <p className="text-xs" style={{ color: 'var(--accent-red)' }}>
                      {error}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {fileInfo.warnings.length > 0 && (
              <div
                className="space-y-1 pt-3 border-t"
                style={{ borderColor: 'var(--border-color)' }}
              >
                {fileInfo.warnings.map((warning, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <AlertCircle size={14} className="flex-shrink-0 mt-0.5" style={{ color: '#f59e0b' }} />
                    <p className="text-xs" style={{ color: '#f59e0b' }}>
                      {warning}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    )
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
    return (
      <div className="space-y-4">
        {renderUploadZone(
          crystallizerFile,
          crystallizerDragOver,
          crystallizerInputRef,
          handleCrystallizerFile,
          (e) => handleDragOver(e, setCrystallizerDragOver),
          (e) => handleDragLeave(e, setCrystallizerDragOver),
          (e) => handleDrop(e, setCrystallizerDragOver, handleCrystallizerFile),
          '结晶器参数',
          '上传结晶器几何参数与配置文件',
        )}
        {renderUploadZone(
          solutionFile,
          solutionDragOver,
          solutionInputRef,
          handleSolutionFile,
          (e) => handleDragOver(e, setSolutionDragOver),
          (e) => handleDragLeave(e, setSolutionDragOver),
          (e) => handleDrop(e, setSolutionDragOver, handleSolutionFile),
          '溶液组成',
          '上传溶液各组分的浓度与比例数据',
        )}
        {renderUploadZone(
          temperatureFile,
          temperatureDragOver,
          temperatureInputRef,
          handleTemperatureFile,
          (e) => handleDragOver(e, setTemperatureDragOver),
          (e) => handleDragLeave(e, setTemperatureDragOver),
          (e) => handleDrop(e, setTemperatureDragOver, handleTemperatureFile),
          '温度曲线',
          '上传降温程序的温度-时间曲线数据',
        )}
        <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>
          支持 .json 和 .csv 格式文件，文件上传为可选操作
        </p>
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

    const fileErrors: Array<{ category: string; errors: string[]; warnings: string[] }> = []
    if (crystallizerFile.uploaded && (crystallizerFile.errors.length > 0 || crystallizerFile.warnings.length > 0)) {
      fileErrors.push({
        category: '结晶器参数文件',
        errors: crystallizerFile.errors,
        warnings: crystallizerFile.warnings,
      })
    }
    if (solutionFile.uploaded && (solutionFile.errors.length > 0 || solutionFile.warnings.length > 0)) {
      fileErrors.push({
        category: '溶液组成文件',
        errors: solutionFile.errors,
        warnings: solutionFile.warnings,
      })
    }
    if (temperatureFile.uploaded && (temperatureFile.errors.length > 0 || temperatureFile.warnings.length > 0)) {
      fileErrors.push({
        category: '温度曲线文件',
        errors: temperatureFile.errors,
        warnings: temperatureFile.warnings,
      })
    }

    const allPassed = validationPassed && !hasFileParseErrors()

    return (
      <div className="space-y-4">
        <div>
          <p className="text-sm font-medium mb-3" style={{ color: 'var(--text-primary)' }}>
            参数校验
          </p>
          <div className="space-y-2">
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
                    <span className="text-xs ml-auto" style={{ color: 'var(--accent-red)' }}>
                      {error.message}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {(crystallizerFile.uploaded || solutionFile.uploaded || temperatureFile.uploaded) && (
          <div>
            <p className="text-sm font-medium mb-3" style={{ color: 'var(--text-primary)' }}>
              文件字段校验
            </p>
            <div className="space-y-2">
              {crystallizerFile.uploaded && (
                <div
                  className="flex items-center gap-3 px-4 py-3 rounded-lg"
                  style={{ backgroundColor: 'var(--bg-secondary)' }}
                >
                  {crystallizerFile.missingFields.length > 0 ? (
                    <>
                      <XCircle size={18} style={{ color: 'var(--accent-red)' }} />
                      <span className="text-sm" style={{ color: 'var(--accent-red)' }}>
                        结晶器参数文件 缺少字段: {crystallizerFile.missingFields.join(', ')}
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle size={18} style={{ color: 'var(--accent-green)' }} />
                      <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                        结晶器参数文件 必需字段完整
                      </span>
                    </>
                  )}
                </div>
              )}
              {solutionFile.uploaded && (
                <div
                  className="flex items-center gap-3 px-4 py-3 rounded-lg"
                  style={{ backgroundColor: 'var(--bg-secondary)' }}
                >
                  {solutionFile.missingFields.length > 0 ? (
                    <>
                      <XCircle size={18} style={{ color: 'var(--accent-red)' }} />
                      <span className="text-sm" style={{ color: 'var(--accent-red)' }}>
                        溶液组成文件 缺少字段: {solutionFile.missingFields.join(', ')}
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle size={18} style={{ color: 'var(--accent-green)' }} />
                      <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                        溶液组成文件 必需字段完整
                      </span>
                    </>
                  )}
                </div>
              )}
              {temperatureFile.uploaded && (
                <div
                  className="flex items-center gap-3 px-4 py-3 rounded-lg"
                  style={{ backgroundColor: 'var(--bg-secondary)' }}
                >
                  {temperatureFile.missingFields.length > 0 ? (
                    <>
                      <XCircle size={18} style={{ color: 'var(--accent-red)' }} />
                      <span className="text-sm" style={{ color: 'var(--accent-red)' }}>
                        温度曲线文件 缺少字段: {temperatureFile.missingFields.join(', ')}
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle size={18} style={{ color: 'var(--accent-green)' }} />
                      <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                        温度曲线文件 必需字段完整
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {fileErrors.length > 0 && (
          <div>
            <p className="text-sm font-medium mb-3" style={{ color: 'var(--text-primary)' }}>
              文件解析
            </p>
            <div className="space-y-3">
              {fileErrors.map(({ category, errors, warnings }) => (
                <div
                  key={category}
                  className="px-4 py-3 rounded-lg"
                  style={{ backgroundColor: 'var(--bg-secondary)' }}
                >
                  <p className="text-sm font-medium mb-2" style={{ color: 'var(--text-primary)' }}>
                    {category}
                  </p>
                  {errors.length > 0 && (
                    <div className="space-y-1">
                      {errors.map((error, idx) => (
                        <div key={`err-${idx}`} className="flex items-start gap-2">
                          <XCircle size={14} className="flex-shrink-0 mt-0.5" style={{ color: 'var(--accent-red)' }} />
                          <p className="text-xs" style={{ color: 'var(--accent-red)' }}>
                            {error}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                  {warnings.length > 0 && (
                    <div className="space-y-1 mt-2">
                      {warnings.map((warning, idx) => (
                        <div key={`warn-${idx}`} className="flex items-start gap-2">
                          <AlertCircle size={14} className="flex-shrink-0 mt-0.5" style={{ color: '#f59e0b' }} />
                          <p className="text-xs" style={{ color: '#f59e0b' }}>
                            {warning}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {!allPassed && (
          <div
            className="mt-2 px-4 py-3 rounded-lg"
            style={{
              backgroundColor: 'rgba(239,68,68,0.1)',
              border: '1px solid var(--accent-red)',
            }}
          >
            <p className="text-sm font-medium" style={{ color: 'var(--accent-red)' }}>
              校验未通过，请检查以下问题：
            </p>
            <ul className="mt-2 space-y-1">
              {validationErrors.length > 0 && (
                <li className="text-xs" style={{ color: 'var(--accent-red)' }}>
                  • {validationErrors.length} 项参数校验未通过
                </li>
              )}
              {hasFileParseErrors() && (
                <li className="text-xs" style={{ color: 'var(--accent-red)' }}>
                  • 文件解析存在错误
                </li>
              )}
              {((crystallizerFile.uploaded && crystallizerFile.missingFields.length > 0) ||
                (solutionFile.uploaded && solutionFile.missingFields.length > 0) ||
                (temperatureFile.uploaded && temperatureFile.missingFields.length > 0)) && (
                <li className="text-xs" style={{ color: 'var(--accent-red)' }}>
                  • 上传文件缺少必需字段
                </li>
              )}
            </ul>
            <p className="text-xs mt-2" style={{ color: 'var(--text-secondary)' }}>
              请返回修改后重新校验
            </p>
          </div>
        )}

        {allPassed && (
          <div
            className="mt-2 px-4 py-3 rounded-lg"
            style={{
              backgroundColor: 'rgba(16,185,129,0.1)',
              border: '1px solid var(--accent-green)',
            }}
          >
            <p className="text-sm font-medium" style={{ color: 'var(--accent-green)' }}>
              所有校验通过，可以进行下一步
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

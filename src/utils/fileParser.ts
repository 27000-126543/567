export interface ParsedCrystallizerParams {
  volume?: number
  coolingRate?: number
  stirSpeed?: number
  seedAmount?: number
  material?: string
  jacketType?: string
}

export interface ParsedSolutionComposition {
  components: Array<{ name: string; concentration: number }>
  totalConcentration?: number
  solvent?: string
  solute?: string
  supersaturation?: number
}

export interface ParsedTemperatureCurve {
  points: Array<{ time: number; temp: number }>
  duration?: number
  coolingRate?: number
  startTemp?: number
  endTemp?: number
}

export interface FileParseResult<T> {
  success: boolean
  data?: T
  errors: string[]
  warnings: string[]
  missingFields: string[]
  fileName: string
  fileSize: number
  fileType: string
}

function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.')
  return idx === -1 ? '' : fileName.slice(idx + 1).toLowerCase()
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('文件读取失败'))
    reader.readAsText(file)
  })
}

export function parseJSON(text: string): any | null {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export function parseCSV(text: string): string[][] {
  const lines = text.replace(/\r\n/g, '\n').split('\n').filter(line => line.trim().length > 0)
  return lines.map(line => {
    const result: string[] = []
    let current = ''
    let inQuotes = false
    for (let i = 0; i < line.length; i++) {
      const char = line[i]
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"'
          i++
        } else {
          inQuotes = !inQuotes
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim())
        current = ''
      } else {
        current += char
      }
    }
    result.push(current.trim())
    return result
  })
}

function createEmptyResult<T>(file: File): FileParseResult<T> {
  return {
    success: false,
    errors: [],
    warnings: [],
    missingFields: [],
    fileName: file.name,
    fileSize: file.size,
    fileType: getFileExtension(file.name) || 'unknown',
  }
}

function validateCrystallizerParams(params: ParsedCrystallizerParams): { errors: string[]; warnings: string[] } {
  const errors: string[] = []
  const warnings: string[] = []

  if (params.volume !== undefined) {
    if (params.volume <= 0) {
      errors.push('结晶器体积必须大于 0')
    } else if (params.volume > 10000) {
      warnings.push('结晶器体积数值较大，请确认是否正确')
    }
  }

  if (params.coolingRate !== undefined) {
    if (params.coolingRate <= 0) {
      errors.push('冷却速率必须大于 0')
    } else if (params.coolingRate > 20) {
      warnings.push('冷却速率过大，可能超出正常工艺范围')
    }
  }

  if (params.stirSpeed !== undefined) {
    if (params.stirSpeed < 0) {
      errors.push('搅拌转速不能为负数')
    } else if (params.stirSpeed > 2000) {
      warnings.push('搅拌转速较高，请确认设备能力')
    }
  }

  if (params.seedAmount !== undefined) {
    if (params.seedAmount < 0) {
      errors.push('晶种量不能为负数')
    } else if (params.seedAmount > 100) {
      warnings.push('晶种量数值较大，请确认单位是否正确')
    }
  }

  return { errors, warnings }
}

export async function parseCrystallizerFile(
  file: File
): Promise<FileParseResult<ParsedCrystallizerParams>> {
  const result = createEmptyResult<ParsedCrystallizerParams>(file)
  const ext = getFileExtension(file.name)

  try {
    const text = await readFileAsText(file)
    let params: ParsedCrystallizerParams = {}

    if (ext === 'json') {
      const json = parseJSON(text)
      if (!json) {
        result.errors.push('JSON 格式解析失败，请检查文件内容')
        return result
      }

      const volume = json.volume ?? json.crystallizerVolume
      const coolingRate = json.coolingRate
      const stirSpeed = json.stirSpeed ?? json.stirringRate
      const seedAmount = json.seedAmount ?? json.seed
      const material = json.material
      const jacketType = json.jacketType

      params = {
        volume: volume !== undefined ? Number(volume) : undefined,
        coolingRate: coolingRate !== undefined ? Number(coolingRate) : undefined,
        stirSpeed: stirSpeed !== undefined ? Number(stirSpeed) : undefined,
        seedAmount: seedAmount !== undefined ? Number(seedAmount) : undefined,
        material: material !== undefined ? String(material) : undefined,
        jacketType: jacketType !== undefined ? String(jacketType) : undefined,
      }

      const numericFields: Array<keyof ParsedCrystallizerParams> = [
        'volume',
        'coolingRate',
        'stirSpeed',
        'seedAmount',
      ]
      for (const field of numericFields) {
        if (params[field] !== undefined && isNaN(params[field] as number)) {
          result.errors.push(`${field} 字段不是有效的数字`)
        }
      }
    } else if (ext === 'csv') {
      const rows = parseCSV(text)
      if (rows.length < 2) {
        result.errors.push('CSV 文件至少需要包含表头和一行数据')
        return result
      }

      const headers = rows[0].map(h => h.trim().toLowerCase())
      const dataRow = rows[1]

      const getValue = (names: string[]): string | undefined => {
        for (const name of names) {
          const idx = headers.indexOf(name.toLowerCase())
          if (idx !== -1 && idx < dataRow.length) {
            return dataRow[idx]
          }
        }
        return undefined
      }

      const volumeVal = getValue(['volume', 'crystallizerVolume', '体积', '结晶器体积'])
      const coolingRateVal = getValue(['coolingRate', '冷却速率', '降温速率'])
      const stirSpeedVal = getValue(['stirSpeed', 'stirringRate', '搅拌转速', '转速'])
      const seedAmountVal = getValue(['seedAmount', 'seed', '晶种量', '晶种添加量'])
      const materialVal = getValue(['material', '材质'])
      const jacketTypeVal = getValue(['jacketType', '夹套类型'])

      params = {
        volume: volumeVal !== undefined ? Number(volumeVal) : undefined,
        coolingRate: coolingRateVal !== undefined ? Number(coolingRateVal) : undefined,
        stirSpeed: stirSpeedVal !== undefined ? Number(stirSpeedVal) : undefined,
        seedAmount: seedAmountVal !== undefined ? Number(seedAmountVal) : undefined,
        material: materialVal ?? undefined,
        jacketType: jacketTypeVal ?? undefined,
      }

      const numericFields: Array<[keyof ParsedCrystallizerParams, string]> = [
        ['volume', '体积'],
        ['coolingRate', '冷却速率'],
        ['stirSpeed', '搅拌转速'],
        ['seedAmount', '晶种量'],
      ]
      for (const [field, label] of numericFields) {
        if (params[field] !== undefined && isNaN(params[field] as number)) {
          result.errors.push(`${label} 字段不是有效的数字`)
        }
      }
    } else {
      result.errors.push(`不支持的文件格式: .${ext}，仅支持 .json 和 .csv`)
      return result
    }

    const validation = validateCrystallizerParams(params)
    result.errors.push(...validation.errors)
    result.warnings.push(...validation.warnings)

    const missingFields: string[] = []
    if (params.volume === undefined) {
      missingFields.push('体积(volume/crystallizerVolume)')
    }
    if (params.coolingRate === undefined) {
      missingFields.push('冷却速率(coolingRate/冷却速率)')
    }
    if (params.stirSpeed === undefined) {
      missingFields.push('搅拌转速(stirSpeed/stirringRate)')
    }
    result.missingFields = missingFields
    for (const field of missingFields) {
      result.errors.push(`缺少必需字段: ${field}`)
    }

    const hasAnyField = Object.values(params).some(v => v !== undefined)
    if (!hasAnyField) {
      result.warnings.push('未识别到任何参数字段，请检查字段名称是否正确')
    }

    if (result.errors.length === 0) {
      result.success = true
      result.data = params
    }
  } catch (e) {
    result.errors.push(`文件解析过程中发生错误: ${e instanceof Error ? e.message : String(e)}`)
  }

  return result
}

function validateSolutionComposition(comp: ParsedSolutionComposition): {
  errors: string[]
  warnings: string[]
} {
  const errors: string[] = []
  const warnings: string[] = []

  if (comp.components.length === 0) {
    errors.push('未找到任何组分数据')
    return { errors, warnings }
  }

  for (const component of comp.components) {
    if (!component.name || component.name.trim().length === 0) {
      errors.push('存在未命名的组分')
    }
    if (isNaN(component.concentration)) {
      errors.push(`组分 ${component.name || '未知'} 的浓度不是有效数字`)
    } else if (component.concentration < 0) {
      errors.push(`组分 ${component.name} 的浓度不能为负数`)
    }
  }

  const totalConcentration = comp.components.reduce((sum, c) => sum + (isNaN(c.concentration) ? 0 : c.concentration), 0)

  if (totalConcentration > 0) {
    if (Math.abs(totalConcentration - 100) > 5 && totalConcentration <= 101) {
      warnings.push(`组分浓度总和为 ${totalConcentration.toFixed(2)}%，与 100% 有偏差`)
    } else if (totalConcentration > 101) {
      errors.push(`组分浓度总和为 ${totalConcentration.toFixed(2)}%，超过 100%`)
    }
  }

  if (comp.supersaturation !== undefined) {
    if (comp.supersaturation <= 0) {
      errors.push('过饱和度必须大于 0')
    } else if (comp.supersaturation > 10) {
      warnings.push('过饱和度数值较高，请确认是否合理')
    }
  }

  return { errors, warnings }
}

export async function parseSolutionFile(
  file: File
): Promise<FileParseResult<ParsedSolutionComposition>> {
  const result = createEmptyResult<ParsedSolutionComposition>(file)
  const ext = getFileExtension(file.name)

  try {
    const text = await readFileAsText(file)
    let composition: ParsedSolutionComposition = { components: [] }

    if (ext === 'json') {
      const json = parseJSON(text)
      if (!json) {
        result.errors.push('JSON 格式解析失败，请检查文件内容')
        return result
      }

      const componentsRaw = json.components ?? json.composition ?? json.solute ?? []
      const components: Array<{ name: string; concentration: number }> = []

      if (Array.isArray(componentsRaw)) {
        for (const item of componentsRaw) {
          if (item && typeof item === 'object') {
            const name = item.name ?? item.component ?? item.solute ?? ''
            const concentration = Number(item.concentration ?? item.amount ?? item.fraction ?? 0)
            components.push({ name: String(name), concentration })
          }
        }
      } else if (componentsRaw && typeof componentsRaw === 'object') {
        for (const [name, conc] of Object.entries(componentsRaw)) {
          components.push({ name, concentration: Number(conc) })
        }
      }

      composition = {
        components,
        totalConcentration: json.totalConcentration !== undefined ? Number(json.totalConcentration) : undefined,
        solvent: json.solvent !== undefined ? String(json.solvent) : undefined,
        solute: json.solute !== undefined ? String(json.solute) : undefined,
        supersaturation: json.supersaturation !== undefined ? Number(json.supersaturation) : undefined,
      }
    } else if (ext === 'csv') {
      const rows = parseCSV(text)
      if (rows.length < 2) {
        result.errors.push('CSV 文件至少需要包含表头和一行数据')
        return result
      }

      const firstRow = rows[0].map(h => h.trim().toLowerCase())
      const hasHeader = firstRow.some(h =>
        ['name', 'component', 'solute', 'concentration', '浓度', '组分', '名称'].includes(h.toLowerCase())
      )

      const startIdx = hasHeader ? 1 : 0
      const components: Array<{ name: string; concentration: number }> = []

      for (let i = startIdx; i < rows.length; i++) {
        const row = rows[i]
        if (row.length >= 2) {
          const name = row[0].trim()
          const concentration = Number(row[1].trim())
          if (name) {
            components.push({ name, concentration })
          }
        }
      }

      composition = { components }
    } else {
      result.errors.push(`不支持的文件格式: .${ext}，仅支持 .json 和 .csv`)
      return result
    }

    const validation = validateSolutionComposition(composition)
    result.errors.push(...validation.errors)
    result.warnings.push(...validation.warnings)

    if (composition.components.length === 0) {
      result.missingFields = ['溶液组分(components/composition)']
      result.errors.push('缺少必需数据: 溶液组分(components/composition)未找到')
    }

    if (composition.components.length > 0 && composition.totalConcentration === undefined) {
      const total = composition.components.reduce((sum, c) => sum + (isNaN(c.concentration) ? 0 : c.concentration), 0)
      if (total > 0) {
        composition.totalConcentration = total
      }
    }

    if (result.errors.length === 0) {
      result.success = true
      result.data = composition
    }
  } catch (e) {
    result.errors.push(`文件解析过程中发生错误: ${e instanceof Error ? e.message : String(e)}`)
  }

  return result
}

function validateTemperatureCurve(curve: ParsedTemperatureCurve): {
  errors: string[]
  warnings: string[]
} {
  const errors: string[] = []
  const warnings: string[] = []

  if (curve.points.length === 0) {
    errors.push('未找到任何温度曲线数据点')
    return { errors, warnings }
  }

  if (curve.points.length < 2) {
    warnings.push('温度曲线数据点过少，至少需要 2 个点才能计算冷却速率')
  }

  for (let i = 0; i < curve.points.length; i++) {
    const point = curve.points[i]
    if (isNaN(point.time)) {
      errors.push(`第 ${i + 1} 个数据点的时间不是有效数字`)
    }
    if (isNaN(point.temp)) {
      errors.push(`第 ${i + 1} 个数据点的温度不是有效数字`)
    }
  }

  if (curve.points.length >= 2) {
    for (let i = 1; i < curve.points.length; i++) {
      if (!isNaN(curve.points[i].time) && !isNaN(curve.points[i - 1].time)) {
        if (curve.points[i].time < curve.points[i - 1].time) {
          errors.push(`第 ${i + 1} 个数据点的时间小于前一个点，时间应递增`)
          break
        } else if (curve.points[i].time === curve.points[i - 1].time) {
          warnings.push(`第 ${i + 1} 个数据点与前一个点时间相同`)
        }
      }
    }

    let isCooling = true
    let hasTempChange = false
    for (let i = 1; i < curve.points.length; i++) {
      if (!isNaN(curve.points[i].temp) && !isNaN(curve.points[i - 1].temp)) {
        if (curve.points[i].temp > curve.points[i - 1].temp) {
          isCooling = false
          hasTempChange = true
          break
        } else if (curve.points[i].temp < curve.points[i - 1].temp) {
          hasTempChange = true
        }
      }
    }

    if (!isCooling && hasTempChange) {
      warnings.push('温度曲线存在升温段，请注意这是冷却结晶模拟')
    }

    if (!hasTempChange) {
      warnings.push('温度曲线为恒温，没有温度变化')
    }
  }

  return { errors, warnings }
}

function calculateTemperatureStats(curve: ParsedTemperatureCurve): ParsedTemperatureCurve {
  const points = curve.points
  if (points.length < 2) return curve

  const validPoints = points.filter(p => !isNaN(p.time) && !isNaN(p.temp))
  if (validPoints.length < 2) return curve

  const first = validPoints[0]
  const last = validPoints[validPoints.length - 1]

  const duration = last.time - first.time
  const tempDiff = last.temp - first.temp
  const coolingRate = duration > 0 ? Math.abs(tempDiff) / duration : 0

  return {
    ...curve,
    duration,
    coolingRate: coolingRate > 0 ? coolingRate : undefined,
    startTemp: first.temp,
    endTemp: last.temp,
  }
}

export async function parseTemperatureFile(
  file: File
): Promise<FileParseResult<ParsedTemperatureCurve>> {
  const result = createEmptyResult<ParsedTemperatureCurve>(file)
  const ext = getFileExtension(file.name)

  try {
    const text = await readFileAsText(file)
    let curve: ParsedTemperatureCurve = { points: [] }

    if (ext === 'json') {
      const json = parseJSON(text)
      if (!json) {
        result.errors.push('JSON 格式解析失败，请检查文件内容')
        return result
      }

      const pointsRaw = json.points ?? json.temperatureCurve ?? json.curve ?? json.data ?? []
      const points: Array<{ time: number; temp: number }> = []

      if (Array.isArray(pointsRaw)) {
        for (const item of pointsRaw) {
          if (item && typeof item === 'object') {
            const time = Number(item.time ?? item.t ?? 0)
            const temp = Number(item.temp ?? item.temperature ?? item.T ?? 0)
            points.push({ time, temp })
          }
        }
      }

      curve = {
        points,
        duration: json.duration !== undefined ? Number(json.duration) : undefined,
        coolingRate: json.coolingRate !== undefined ? Number(json.coolingRate) : undefined,
        startTemp: json.startTemp !== undefined ? Number(json.startTemp) : undefined,
        endTemp: json.endTemp !== undefined ? Number(json.endTemp) : undefined,
      }
    } else if (ext === 'csv') {
      const rows = parseCSV(text)
      if (rows.length < 2) {
        result.errors.push('CSV 文件至少需要包含表头和一行数据')
        return result
      }

      const firstRow = rows[0].map(h => h.trim().toLowerCase())
      const hasHeader = firstRow.some(h =>
        ['time', 'temp', 'temperature', '时间', '温度'].includes(h.toLowerCase())
      )

      const startIdx = hasHeader ? 1 : 0
      const points: Array<{ time: number; temp: number }> = []

      for (let i = startIdx; i < rows.length; i++) {
        const row = rows[i]
        if (row.length >= 2) {
          const time = Number(row[0].trim())
          const temp = Number(row[1].trim())
          points.push({ time, temp })
        }
      }

      curve = { points }
    } else {
      result.errors.push(`不支持的文件格式: .${ext}，仅支持 .json 和 .csv`)
      return result
    }

    const validation = validateTemperatureCurve(curve)
    result.errors.push(...validation.errors)
    result.warnings.push(...validation.warnings)

    if (curve.points.length < 2) {
      result.missingFields = ['温度曲线(points/temperatureCurve)']
      result.errors.push('缺少必需数据: 温度曲线(points/temperatureCurve)至少需要2个数据点')
    }

    curve = calculateTemperatureStats(curve)

    if (result.errors.length === 0) {
      result.success = true
      result.data = curve
    }
  } catch (e) {
    result.errors.push(`文件解析过程中发生错误: ${e instanceof Error ? e.message : String(e)}`)
  }

  return result
}

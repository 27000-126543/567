import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'

export interface ReportData {
  taskName: string
  formulaName: string
  creatorName: string
  createdAt: string
  parameters: {
    crystallizerVolume: number
    coolingRate: number
    stirSpeed: number
    seedAmount: number
  }
  results: {
    crystalFormPurity: number
    yieldPrediction: number
    theoreticalYield: number
    efficiency: number
    dominantForm: string
    purityByForm: { alpha: number; beta: number; gamma: number }
    sizeDistribution: Array<{ range: string; frequency: number }>
    crystalFormEvolution: Array<{ time: number; alpha: number; beta: number; gamma: number }>
  }
  warnings: Array<{
    type: string
    severity: string
    message: string
  }>
  reportVersion?: {
    version: number
    trigger: 'initial_simulation' | 'review_simulation' | 'approval_release'
    fileName: string
  }
}

const PAGE_WIDTH = 210
const PAGE_HEIGHT = 297
const MARGIN = 20
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const HEADER_HEIGHT = 25

const COLORS = {
  primaryBlue: [29, 78, 216],
  darkBlue: [30, 58, 138],
  lightBlue: [219, 234, 254],
  mediumBlue: [59, 130, 246],
  gray: [107, 114, 128],
  lightGray: [243, 244, 246],
  darkGray: [55, 65, 81],
  white: [255, 255, 255],
  black: [0, 0, 0],
  red: [239, 68, 68],
  amber: [245, 158, 11],
  green: [16, 185, 129],
  alpha: [59, 130, 246],
  beta: [16, 185, 129],
  gamma: [245, 158, 11],
}

function setTextColor(doc: jsPDF, color: number[]) {
  doc.setTextColor(color[0], color[1], color[2])
}

function setFillColor(doc: jsPDF, color: number[]) {
  doc.setFillColor(color[0], color[1], color[2])
}

function setDrawColor(doc: jsPDF, color: number[]) {
  doc.setDrawColor(color[0], color[1], color[2])
}

function drawHeader(doc: jsPDF, pageNum: number, totalPages?: number) {
  setFillColor(doc, COLORS.primaryBlue)
  doc.rect(0, 0, PAGE_WIDTH, HEADER_HEIGHT, 'F')

  setFillColor(doc, COLORS.darkBlue)
  doc.rect(0, HEADER_HEIGHT - 3, PAGE_WIDTH, 3, 'F')

  setTextColor(doc, COLORS.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text('Crystallization Simulation Platform', MARGIN, 16)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  const pageText = totalPages ? `Page ${pageNum} / ${totalPages}` : `Page ${pageNum}`
  doc.text(pageText, PAGE_WIDTH - MARGIN, 16, { align: 'right' })
}

function drawFooter(doc: jsPDF, pageNum: number) {
  setDrawColor(doc, COLORS.lightGray)
  doc.line(MARGIN, PAGE_HEIGHT - 15, PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 15)

  setTextColor(doc, COLORS.gray)
  doc.setFontSize(8)
  doc.setFont('helvetica', 'normal')
  doc.text('Confidential - For Internal Use Only', MARGIN, PAGE_HEIGHT - 10)
  doc.text(new Date().toLocaleString('en-US'), PAGE_WIDTH - MARGIN, PAGE_HEIGHT - 10, {
    align: 'right',
  })
}

function drawWatermark(doc: jsPDF) {
  setTextColor(doc, [235, 235, 235])
  doc.setFontSize(40)
  doc.setFont('helvetica', 'bold')
  doc.text('CONFIDENTIAL', PAGE_WIDTH / 2, PAGE_HEIGHT / 2, {
    align: 'center',
    angle: -45,
  })
}

function drawSectionTitle(doc: jsPDF, title: string, y: number): number {
  setTextColor(doc, COLORS.darkBlue)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text(title, MARGIN, y)

  setDrawColor(doc, COLORS.mediumBlue)
  doc.setLineWidth(0.8)
  doc.line(MARGIN, y + 2, PAGE_WIDTH - MARGIN, y + 2)
  doc.setLineWidth(0.2)

  return y + 8
}

function drawLabelValue(
  doc: jsPDF,
  label: string,
  value: string,
  x: number,
  y: number,
  valueColor?: number[]
): number {
  setTextColor(doc, COLORS.gray)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(label, x, y)

  setTextColor(doc, valueColor || COLORS.darkGray)
  doc.setFont('helvetica', 'bold')
  doc.text(value, x + 55, y)

  return y + 6
}

function drawTableHeader(doc: jsPDF, columns: string[], colWidths: number[], x: number, y: number): number {
  setFillColor(doc, COLORS.primaryBlue)
  setTextColor(doc, COLORS.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)

  let currentX = x
  const rowHeight = 8

  columns.forEach((col, i) => {
    doc.rect(currentX, y, colWidths[i], rowHeight, 'F')
    doc.text(col, currentX + 2, y + 5.5)
    currentX += colWidths[i]
  })

  return y + rowHeight
}

function drawTableRow(
  doc: jsPDF,
  columns: string[],
  colWidths: number[],
  x: number,
  y: number,
  isAlternate: boolean,
  textColors?: Array<number[]>
): number {
  const rowHeight = 7

  if (isAlternate) {
    setFillColor(doc, COLORS.lightGray)
    let currentX = x
    colWidths.forEach((w) => {
      doc.rect(currentX, y, w, rowHeight, 'F')
      currentX += w
    })
  }

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)

  let currentX = x
  columns.forEach((col, i) => {
    if (textColors && textColors[i]) {
      setTextColor(doc, textColors[i])
    } else {
      setTextColor(doc, COLORS.darkGray)
    }
    doc.text(col, currentX + 2, y + 5)
    currentX += colWidths[i]
  })

  return y + rowHeight
}

function drawBarChart(
  doc: jsPDF,
  data: Array<{ range: string; frequency: number }>,
  x: number,
  y: number,
  width: number,
  height: number
): number {
  const chartTitle = 'Size Distribution'
  setTextColor(doc, COLORS.darkGray)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text(chartTitle, x + width / 2, y + 5, { align: 'center' })

  const chartTop = y + 12
  const chartBottom = chartTop + height - 20
  const chartLeft = x + 15
  const chartRight = x + width - 5
  const chartHeight = chartBottom - chartTop
  const chartWidth = chartRight - chartLeft

  setDrawColor(doc, COLORS.gray)
  doc.setLineWidth(0.3)
  doc.line(chartLeft, chartTop, chartLeft, chartBottom)
  doc.line(chartLeft, chartBottom, chartRight, chartBottom)

  const maxFreq = Math.max(...data.map((d) => d.frequency)) * 1.1

  const yTicks = 5
  for (let i = 0; i <= yTicks; i++) {
    const yPos = chartBottom - (i / yTicks) * chartHeight
    const value = ((maxFreq * i) / yTicks).toFixed(0)
    setTextColor(doc, COLORS.gray)
    doc.setFontSize(7)
    doc.text(value, chartLeft - 2, yPos + 2, { align: 'right' })
    setDrawColor(doc, [230, 230, 230])
    doc.line(chartLeft, yPos, chartRight, yPos)
  }

  const barGap = 2
  const barWidth = (chartWidth - barGap * (data.length - 1)) / data.length

  data.forEach((item, i) => {
    const barHeight = (item.frequency / maxFreq) * chartHeight
    const barX = chartLeft + i * (barWidth + barGap)
    const barY = chartBottom - barHeight

    setFillColor(doc, COLORS.mediumBlue)
    doc.roundedRect(barX, barY, barWidth, barHeight, 1, 1, 'F')

    setTextColor(doc, COLORS.darkGray)
    doc.setFontSize(6)
    doc.text(item.range, barX + barWidth / 2, chartBottom + 8, { align: 'center' })
  })

  setTextColor(doc, COLORS.gray)
  doc.setFontSize(8)
  doc.text('Frequency (%)', chartLeft - 12, chartTop + chartHeight / 2, {
    align: 'center',
    angle: 90,
  })

  setTextColor(doc, COLORS.gray)
  doc.setFontSize(8)
  doc.text('Size Range (um)', chartLeft + chartWidth / 2, chartBottom + 14, {
    align: 'center',
  })

  return y + height
}

function drawLineChart(
  doc: jsPDF,
  data: Array<{ time: number; alpha: number; beta: number; gamma: number }>,
  x: number,
  y: number,
  width: number,
  height: number
): number {
  const chartTitle = 'Crystal Form Evolution'
  setTextColor(doc, COLORS.darkGray)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text(chartTitle, x + width / 2, y + 5, { align: 'center' })

  const chartTop = y + 12
  const chartBottom = chartTop + height - 28
  const chartLeft = x + 15
  const chartRight = x + width - 5
  const chartHeight = chartBottom - chartTop
  const chartWidth = chartRight - chartLeft

  setDrawColor(doc, COLORS.gray)
  doc.setLineWidth(0.3)
  doc.line(chartLeft, chartTop, chartLeft, chartBottom)
  doc.line(chartLeft, chartBottom, chartRight, chartBottom)

  const maxTime = Math.max(...data.map((d) => d.time))

  const yTicks = 5
  for (let i = 0; i <= yTicks; i++) {
    const yPos = chartBottom - (i / yTicks) * chartHeight
    const value = ((100 * i) / yTicks).toFixed(0)
    setTextColor(doc, COLORS.gray)
    doc.setFontSize(7)
    doc.text(value + '%', chartLeft - 2, yPos + 2, { align: 'right' })
    setDrawColor(doc, [230, 230, 230])
    doc.line(chartLeft, yPos, chartRight, yPos)
  }

  const xTicks = 5
  for (let i = 0; i <= xTicks; i++) {
    const xPos = chartLeft + (i / xTicks) * chartWidth
    const value = ((maxTime * i) / xTicks).toFixed(0)
    setTextColor(doc, COLORS.gray)
    doc.setFontSize(7)
    doc.text(value, xPos, chartBottom + 6, { align: 'center' })
  }

  const forms = [
    { key: 'alpha', color: COLORS.alpha, label: 'Alpha' },
    { key: 'beta', color: COLORS.beta, label: 'Beta' },
    { key: 'gamma', color: COLORS.gamma, label: 'Gamma' },
  ] as const

  forms.forEach((form) => {
    setDrawColor(doc, form.color)
    doc.setLineWidth(1.2)
    let started = false

    for (let i = 0; i < data.length; i++) {
      const xPos = chartLeft + (data[i].time / maxTime) * chartWidth
      const yPos = chartBottom - ((data[i][form.key] as number) / 100) * chartHeight

      if (!started) {
        doc.moveTo(xPos, yPos)
        started = true
      } else {
        doc.lineTo(xPos, yPos)
      }
    }
    doc.stroke()
  })

  doc.setLineWidth(0.2)

  const legendY = chartBottom + 16
  const legendItemWidth = 30
  const legendStartX = x + width / 2 - (forms.length * legendItemWidth) / 2

  forms.forEach((form, i) => {
    const lx = legendStartX + i * legendItemWidth
    setFillColor(doc, form.color)
    doc.rect(lx, legendY - 3, 8, 4, 'F')
    setTextColor(doc, COLORS.darkGray)
    doc.setFontSize(8)
    doc.text(form.label, lx + 10, legendY)
  })

  setTextColor(doc, COLORS.gray)
  doc.setFontSize(8)
  doc.text('Time (min)', chartLeft + chartWidth / 2, chartBottom + 12, {
    align: 'center',
  })

  return y + height
}

function drawWarningCard(
  doc: jsPDF,
  warning: { type: string; severity: string; message: string },
  x: number,
  y: number,
  width: number
): number {
  const severityColors: Record<string, number[]> = {
    critical: COLORS.red,
    warning: COLORS.amber,
    info: COLORS.mediumBlue,
  }
  const severityBg: Record<string, number[]> = {
    critical: [254, 226, 226],
    warning: [254, 243, 199],
    info: [219, 234, 254],
  }

  const barColor = severityColors[warning.severity] || COLORS.gray
  const bgColor = severityBg[warning.severity] || COLORS.lightGray

  const cardHeight = 16

  setFillColor(doc, bgColor)
  doc.roundedRect(x, y, width, cardHeight, 2, 2, 'F')

  setFillColor(doc, barColor)
  doc.rect(x, y, 4, cardHeight, 'F')

  setTextColor(doc, barColor)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text(warning.type.toUpperCase(), x + 8, y + 6)

  setTextColor(doc, COLORS.darkGray)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text(warning.message, x + 8, y + 12)

  return y + cardHeight + 4
}

async function captureChart(element: HTMLElement): Promise<string | null> {
  try {
    const canvas = await html2canvas(element, {
      scale: 2,
      backgroundColor: '#ffffff',
      logging: false,
      useCORS: true,
    })
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

export async function generateReportPDF(
  data: ReportData,
  sizeChartElement?: HTMLElement | null,
  evolutionChartElement?: HTMLElement | null
): Promise<Blob> {
  const doc = new jsPDF({
    orientation: 'p',
    unit: 'mm',
    format: 'a4',
    compress: true,
  })

  doc.setFont('helvetica')

  const totalPages = 4
  let currentY = HEADER_HEIGHT + 10

  drawWatermark(doc)
  drawHeader(doc, 1, totalPages)

  setTextColor(doc, COLORS.darkBlue)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text('Crystallization Simulation Report', PAGE_WIDTH / 2, currentY + 15, {
    align: 'center',
  })

  setTextColor(doc, COLORS.gray)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.text('结晶过程模拟平台 - Simulation Results Summary', PAGE_WIDTH / 2, currentY + 23, {
    align: 'center',
  })

  if (data.reportVersion) {
    const { version, trigger } = data.reportVersion
    const triggerMap: Record<string, { label: string; bg: number[]; fg: number[] }> = {
      initial_simulation: { label: 'Initial Simulation 初始模拟', bg: [59, 130, 246], fg: COLORS.white },
      review_simulation: { label: 'Review Simulation 复核模拟', bg: [245, 158, 11], fg: COLORS.white },
      approval_release: { label: 'Approval Release 审批放行', bg: [16, 185, 129], fg: COLORS.white },
    }
    const badge = triggerMap[trigger] || triggerMap.initial_simulation
    const badgeText = `V${version}  ·  ${badge.label}`
    const badgeWidth = 80
    const badgeHeight = 10
    const badgeX = PAGE_WIDTH / 2 - badgeWidth / 2
    const badgeY = currentY + 28
    setFillColor(doc, badge.bg)
    doc.roundedRect(badgeX, badgeY, badgeWidth, badgeHeight, 3, 3, 'F')
    setTextColor(doc, badge.fg)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.text(badgeText, PAGE_WIDTH / 2, badgeY + 6.5, { align: 'center' })
    currentY += 8
  }

  currentY += 35

  setFillColor(doc, COLORS.lightBlue)
  doc.roundedRect(MARGIN, currentY, CONTENT_WIDTH, 28, 3, 3, 'F')

  setTextColor(doc, COLORS.darkBlue)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text('Task Information', MARGIN + 8, currentY + 8)

  const infoY = currentY + 8
  drawLabelValue(doc, 'Task Name:', data.taskName, MARGIN + 8, infoY + 10)
  drawLabelValue(doc, 'Formula:', data.formulaName, MARGIN + 85, infoY + 10)
  drawLabelValue(doc, 'Created by:', data.creatorName, MARGIN + 8, infoY + 18)
  drawLabelValue(doc, 'Created at:', data.createdAt, MARGIN + 85, infoY + 18)

  currentY += 40

  currentY = drawSectionTitle(doc, '1. Task Parameters', currentY)

  const paramColWidths = [45, 40, 45, 40]
  const paramHeaders = ['Parameter', 'Value', 'Parameter', 'Value']
  const paramRows = [
    ['Crystallizer Volume', `${data.parameters.crystallizerVolume} L`, 'Cooling Rate', `${data.parameters.coolingRate} C/min`],
    ['Stir Speed', `${data.parameters.stirSpeed} rpm`, 'Seed Amount', `${data.parameters.seedAmount} %`],
  ]

  currentY = drawTableHeader(doc, paramHeaders, paramColWidths, MARGIN, currentY)
  paramRows.forEach((row, i) => {
    currentY = drawTableRow(doc, row, paramColWidths, MARGIN, currentY, i % 2 === 0)
  })

  currentY += 5
  currentY = drawSectionTitle(doc, '2. Yield & Purity Summary', currentY)

  const summaryColWidths = [50, 40, 50, 30]
  const summaryHeaders = ['Metric', 'Value', 'Metric', 'Value']
  const summaryRows = [
    ['Crystal Purity', `${data.results.crystalFormPurity.toFixed(1)} %`, 'Yield Prediction', `${data.results.yieldPrediction.toFixed(1)} %`],
    ['Theoretical Yield', `${data.results.theoreticalYield.toFixed(1)} g`, 'Efficiency', `${data.results.efficiency.toFixed(1)} %`],
    ['Dominant Form', data.results.dominantForm, '', ''],
  ]

  currentY = drawTableHeader(doc, summaryHeaders, summaryColWidths, MARGIN, currentY)
  summaryRows.forEach((row, i) => {
    const textColors = i === 2 ? [COLORS.darkGray, COLORS.green, COLORS.darkGray, COLORS.green] : undefined
    currentY = drawTableRow(doc, row, summaryColWidths, MARGIN, currentY, i % 2 === 0, textColors)
  })

  currentY += 5
  currentY = drawSectionTitle(doc, '3. Purity by Crystal Form', currentY)

  const purityColWidths = [50, 40, 50, 30]
  const purityHeaders = ['Form', 'Purity (%)', 'Form', 'Purity (%)']
  const purityRows = [
    ['Alpha Form', data.results.purityByForm.alpha.toFixed(1), 'Beta Form', data.results.purityByForm.beta.toFixed(1)],
    ['Gamma Form', data.results.purityByForm.gamma.toFixed(1), '', ''],
  ]

  currentY = drawTableHeader(doc, purityHeaders, purityColWidths, MARGIN, currentY)
  const purityTextColors = [
    [COLORS.alpha, COLORS.alpha, COLORS.beta, COLORS.beta],
    [COLORS.gamma, COLORS.gamma, COLORS.darkGray, COLORS.darkGray],
  ]
  purityRows.forEach((row, i) => {
    currentY = drawTableRow(doc, row, purityColWidths, MARGIN, currentY, i % 2 === 0, purityTextColors[i])
  })

  drawFooter(doc, 1)

  doc.addPage()
  currentY = HEADER_HEIGHT + 10
  drawWatermark(doc)
  drawHeader(doc, 2, totalPages)

  currentY = drawSectionTitle(doc, '4. Size Distribution', currentY)

  if (sizeChartElement) {
    const chartDataUrl = await captureChart(sizeChartElement)
    if (chartDataUrl) {
      try {
        const imgWidth = CONTENT_WIDTH
        const imgHeight = 100
        doc.addImage(chartDataUrl, 'PNG', MARGIN, currentY, imgWidth, imgHeight)
        currentY += imgHeight + 5
      } catch {
        currentY = drawBarChart(doc, data.results.sizeDistribution, MARGIN, currentY, CONTENT_WIDTH, 100)
      }
    } else {
      currentY = drawBarChart(doc, data.results.sizeDistribution, MARGIN, currentY, CONTENT_WIDTH, 100)
    }
  } else {
    currentY = drawBarChart(doc, data.results.sizeDistribution, MARGIN, currentY, CONTENT_WIDTH, 100)
  }

  currentY += 5
  currentY = drawSectionTitle(doc, 'Size Distribution Data', currentY)

  const distColWidths = [34, 34, 34, 34, 34]
  const distHeaders = ['Range (um)', 'Freq (%)', 'Range (um)', 'Freq (%)', 'Range (um)', 'Freq (%)']

  const mid = Math.ceil(data.results.sizeDistribution.length / 2)
  const distRows: string[][] = []
  for (let i = 0; i < mid; i++) {
    const row: string[] = []
    const item1 = data.results.sizeDistribution[i]
    row.push(item1.range, item1.frequency.toFixed(1))

    const item2 = data.results.sizeDistribution[i + mid]
    if (item2) {
      row.push(item2.range, item2.frequency.toFixed(1))
    } else {
      row.push('', '')
    }

    const item3 = data.results.sizeDistribution[i + mid * 2]
    if (item3) {
      row.push(item3.range, item3.frequency.toFixed(1))
    }

    distRows.push(row)
  }

  const actualDistColWidths = distHeaders.length > 5 ? [28, 22, 28, 22, 28, 22] : distColWidths

  currentY = drawTableHeader(doc, distHeaders.slice(0, actualDistColWidths.length), actualDistColWidths, MARGIN, currentY)
  distRows.forEach((row, i) => {
    currentY = drawTableRow(doc, row.slice(0, actualDistColWidths.length), actualDistColWidths, MARGIN, currentY, i % 2 === 0)
  })

  drawFooter(doc, 2)

  doc.addPage()
  currentY = HEADER_HEIGHT + 10
  drawWatermark(doc)
  drawHeader(doc, 3, totalPages)

  currentY = drawSectionTitle(doc, '5. Crystal Form Evolution', currentY)

  if (evolutionChartElement) {
    const chartDataUrl = await captureChart(evolutionChartElement)
    if (chartDataUrl) {
      try {
        const imgWidth = CONTENT_WIDTH
        const imgHeight = 100
        doc.addImage(chartDataUrl, 'PNG', MARGIN, currentY, imgWidth, imgHeight)
        currentY += imgHeight + 5
      } catch {
        currentY = drawLineChart(doc, data.results.crystalFormEvolution, MARGIN, currentY, CONTENT_WIDTH, 100)
      }
    } else {
      currentY = drawLineChart(doc, data.results.crystalFormEvolution, MARGIN, currentY, CONTENT_WIDTH, 100)
    }
  } else {
    currentY = drawLineChart(doc, data.results.crystalFormEvolution, MARGIN, currentY, CONTENT_WIDTH, 100)
  }

  currentY += 8
  currentY = drawSectionTitle(doc, 'Evolution Data Points', currentY)

  const evoColWidths = [25, 28, 28, 28, 28, 28]
  const evoHeaders = ['Time', 'Alpha (%)', 'Beta (%)', 'Gamma (%)', '', '']
  const evoDataPoints = data.results.crystalFormEvolution.filter((_, i) => i % Math.ceil(data.results.crystalFormEvolution.length / 10) === 0)

  currentY = drawTableHeader(doc, evoHeaders, evoColWidths, MARGIN, currentY)
  evoDataPoints.forEach((point, i) => {
    const row = [
      `${point.time.toFixed(0)} min`,
      point.alpha.toFixed(1),
      point.beta.toFixed(1),
      point.gamma.toFixed(1),
      '',
      '',
    ]
    const textColors = [COLORS.darkGray, COLORS.alpha, COLORS.beta, COLORS.gamma, COLORS.darkGray, COLORS.darkGray]
    currentY = drawTableRow(doc, row, evoColWidths, MARGIN, currentY, i % 2 === 0, textColors)
  })

  drawFooter(doc, 3)

  doc.addPage()
  currentY = HEADER_HEIGHT + 10
  drawWatermark(doc)
  drawHeader(doc, 4, totalPages)

  currentY = drawSectionTitle(doc, '6. Warning Summary', currentY)

  if (data.warnings.length > 0) {
    data.warnings.forEach((warning) => {
      currentY = drawWarningCard(doc, warning, MARGIN, currentY, CONTENT_WIDTH)
    })
  } else {
    setFillColor(doc, [220, 252, 231])
    doc.roundedRect(MARGIN, currentY, CONTENT_WIDTH, 15, 3, 3, 'F')

    setFillColor(doc, COLORS.green)
    doc.rect(MARGIN, currentY, 4, 15, 'F')

    setTextColor(doc, COLORS.green)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.text('No Warnings', MARGIN + 8, currentY + 6)

    setTextColor(doc, COLORS.darkGray)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.text('All parameters are within acceptable ranges. Simulation completed successfully.', MARGIN + 8, currentY + 12)

    currentY += 20
  }

  currentY += 5
  currentY = drawSectionTitle(doc, '7. Report Information', currentY)

  const infoColWidths = [50, 60, 50, 30]
  const infoHeaders = ['Item', 'Details', 'Item', 'Details']
  const now = new Date()
  const infoRows: string[][] = [
    ['Report Generated', now.toLocaleDateString('en-US'), 'Time', now.toLocaleTimeString('en-US')],
    ['Platform', 'Crystallization Simulation Platform', 'Version', 'v1.0.0'],
    ['Data Source', 'Simulation Engine', 'Status', 'Completed'],
  ]
  if (data.reportVersion) {
    const triggerMap: Record<string, string> = {
      initial_simulation: 'Initial Simulation',
      review_simulation: 'Review Simulation',
      approval_release: 'Approval Release',
    }
    infoRows.push(
      ['Report Version', `V${data.reportVersion.version}`, 'Report Type', triggerMap[data.reportVersion.trigger] || 'Unknown'],
      ['Report File', data.reportVersion.fileName, '', ''],
    )
  }

  currentY = drawTableHeader(doc, infoHeaders, infoColWidths, MARGIN, currentY)
  infoRows.forEach((row, i) => {
    currentY = drawTableRow(doc, row, infoColWidths, MARGIN, currentY, i % 2 === 0)
  })

  currentY += 15

  setDrawColor(doc, COLORS.lightGray)
  doc.setLineWidth(0.5)
  doc.line(MARGIN, currentY, PAGE_WIDTH - MARGIN, currentY)

  currentY += 8

  setTextColor(doc, COLORS.gray)
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(9)
  doc.text(
    'This report was generated automatically by the Crystallization Simulation Platform.',
    PAGE_WIDTH / 2,
    currentY,
    { align: 'center' }
  )

  currentY += 5
  doc.text(
    'All data is for simulation purposes only. - 本报告数据仅供模拟参考',
    PAGE_WIDTH / 2,
    currentY,
    { align: 'center' }
  )

  drawFooter(doc, 4)

  return doc.output('blob')
}

export function downloadPDF(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

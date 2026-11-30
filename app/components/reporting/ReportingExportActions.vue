<script setup lang="ts">
import type { CashFlowReport, ContractsReport, DelinquencyReport, DreReport, ReportsView } from '~/types/reporting'
import { prepareReportExport, reportCsv } from '~/utils/report-export'

const props = defineProps<{ report: ReportsView; dateFrom: string; dateTo: string; regime?: string; referenceDate?: string; disabled?: boolean }>()
const currentAuth = useState('auth:current-user', () => null as null | { permissions: string[] })
const canExport = computed(() => currentAuth.value?.permissions.includes('relatorios.export') ?? false)
const { showToast } = useToaster()
const busy = ref(false)

async function exportReport(format: 'csv' | 'xlsx' | 'pdf' | 'print') {
  const printWindow = format === 'print' ? window.open('', '_blank') : null
  if (format === 'print' && !printWindow) {
    showToast('Permita a abertura de janelas para imprimir o relatório.', { title: 'Exportação', type: 'error' })
    return
  }
  busy.value = true
  try {
    const data = await $fetch<CashFlowReport | DreReport | DelinquencyReport | ContractsReport>(`/api/relatorios/export/${props.report}`, {
      query: { dateFrom: props.dateFrom, dateTo: props.dateTo, regime: props.regime, referenceDate: props.referenceDate },
    })
    const table = prepareReportExport(props.report, data)
    const filename = `${props.report}-${props.dateFrom}-${props.dateTo}`
    if (format === 'csv') {
      download(new Blob([reportCsv(table)], { type: 'text/csv;charset=utf-8' }), `${filename}.csv`)
    } else if (format === 'xlsx') {
      const { default: ExcelJS } = await import('exceljs')
      const workbook = new ExcelJS.Workbook()
      const sheet = workbook.addWorksheet('Relatório')
      sheet.addRow([table.title]).font = { bold: true, size: 14 }
      table.metadata.forEach(line => sheet.addRow([line]))
      sheet.addRow([])
      const header = sheet.addRow(table.columns)
      header.font = { bold: true }
      for (const row of [...table.rows, ...table.totals]) {
        const sheetRow = sheet.addRow(row)
        table.moneyColumns.forEach(index => { if (typeof row[index] === 'number') sheetRow.getCell(index + 1).numFmt = '"R$" #,##0.00;[Red]-"R$" #,##0.00' })
      }
      sheet.columns.forEach(column => { column.width = 22 })
      const bytes = await workbook.xlsx.writeBuffer()
      download(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${filename}.xlsx`)
    } else {
      const [{ default: pdfMake }, { default: fonts }] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')])
      pdfMake.addVirtualFileSystem(fonts)
      const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
      const renderRow = (row: (string | number)[]) => table.columns.map((_, index) => {
        const value = row[index] ?? ''
        return typeof value === 'number' && table.moneyColumns.includes(index) ? currency.format(value) : String(value)
      })
      const pdf = pdfMake.createPdf({ pageOrientation: 'landscape', pageSize: 'A4', pageMargins: [28, 32, 28, 32], defaultStyle: { fontSize: 8 }, content: [{ text: table.title, fontSize: 16, bold: true, margin: [0, 0, 0, 8] }, ...table.metadata.map(text => ({ text, margin: [0, 0, 0, 3] })), { table: { headerRows: 1, widths: table.columns.map(() => '*'), body: [table.columns.map(text => ({ text, bold: true })), ...table.rows.map(renderRow), ...table.totals.map(renderRow)] }, layout: 'lightHorizontalLines', margin: [0, 10, 0, 0] }] })
      if (format === 'print' && printWindow) await pdf.print(printWindow)
      else await pdf.download(`${filename}.pdf`)
    }
  } catch {
    printWindow?.close()
    showToast('Não foi possível gerar o relatório. Tente novamente.', { title: 'Exportação', type: 'error' })
  } finally {
    busy.value = false
  }
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
</script>

<template lang="pug">
dd-cluster(v-if="canExport" narrow)
  dd-button(tiny outline :disabled="disabled || busy" @click="exportReport('csv')") CSV
  dd-button(tiny outline :disabled="disabled || busy" @click="exportReport('xlsx')") XLSX
  dd-button(tiny outline :disabled="disabled || busy" @click="exportReport('pdf')") PDF
  dd-button(tiny outline icon="lucide:printer" :disabled="disabled || busy" @click="exportReport('print')") Imprimir
</template>

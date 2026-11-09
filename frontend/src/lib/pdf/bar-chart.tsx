// =============================================================================
// src/lib/pdf/bar-chart.tsx — Gráfico de barras em PDF (primitivas)
// =============================================================================
// Nenhum renderer de PDF gera gráficos automaticamente: desenhamos barras
// com View/Text (Yoga), reutilizando a paleta institucional. Usado no PDF
// dos relatórios RF_S3 (animais) e RF_S4 (evolução mensal).

import { StyleSheet, Text, View } from '@react-pdf/renderer'

type BarChartItem = { label: string; value: number }

// Paleta institucional (ver AGENTS.md)
const BRAND_PRIMARY = '#f6b30d'
const BRAND_FOREGROUND = '#943f00'
const BORDER = '#fe7f16'

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  label: {
    width: 110,
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
  },
  track: {
    flex: 1,
    height: 11,
    backgroundColor: '#fbedcf',
    borderWidth: 0.5,
    borderColor: BORDER,
    marginRight: 6,
    borderRadius: 2,
  },
  bar: {
    height: '100%',
    backgroundColor: BRAND_PRIMARY,
    borderRadius: 2,
  },
  value: {
    width: 34,
    fontSize: 8.5,
    textAlign: 'right',
    color: BRAND_FOREGROUND,
    fontFamily: 'Helvetica-Bold',
  },
})

/** Barras proporcionais ao maior valor; rótulos à esquerda, valor à direita. */
export function BarChart({ items }: { items: BarChartItem[] }) {
  const max = Math.max(...items.map((item) => item.value), 1)
  return (
    <View style={styles.wrapper}>
      {items.map((item) => (
        <View key={item.label} style={styles.row}>
          <Text style={styles.label}>{item.label}</Text>
          <View style={styles.track}>
            <View style={[styles.bar, { width: `${Math.max((item.value / max) * 100, 0)}%` }]} />
          </View>
          <Text style={styles.value}>{item.value}</Text>
        </View>
      ))}
    </View>
  )
}

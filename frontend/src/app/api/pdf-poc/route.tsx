// Fase 0 — POC temporária para validar @react-pdf/renderer no Next 16 + Turbopack
// (issue diegomura/react-pdf#3285). REMOVIDA na fase 5 do módulo de relatórios.
import { renderToBuffer, Document, Page, Text, StyleSheet, View } from '@react-pdf/renderer'
import { NextResponse } from 'next/server'

export const runtime = 'nodejs'

const styles = StyleSheet.create({
  page: { padding: 24 },
  title: { fontSize: 16, fontFamily: 'Helvetica-Bold', color: '#943f00' },
  row: { fontSize: 11, fontFamily: 'Helvetica', marginTop: 8 },
})

export async function GET() {
  const buffer = await renderToBuffer(
    <Document>
      <Page size="A4" style={styles.page}>
        <View>
          <Text style={styles.title}>Ascesa — POC de PDF</Text>
          <Text style={styles.row}>Acentuação: ação, coração, avó, açaí, ônus ✔</Text>
          <Text style={styles.row}>Gerado em: {new Date().toISOString()}</Text>
        </View>
      </Page>
    </Document>,
  )

  // renderToBuffer devolve Buffer (Node); BodyInit do Next espera
  // ArrayBufferView — converter para Uint8Array (mesma memória, sem cópia real).
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: [
      ['Content-Type', 'application/pdf'],
      ['Content-Disposition', `inline; filename*=UTF-8''poc.pdf`],
    ],
  })
}

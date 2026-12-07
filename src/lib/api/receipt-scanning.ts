
import type { ReceiptIngredient } from "@/lib/data/types"

// Scan Receipt using AI API
export async function scanReceipt(
  file: File,
): Promise<{ text: string }> {
  try {
    const formData = new FormData()
    formData.append('file', file)

    const response = await fetch('/api/ilmu-ai/scan-receipt', {
      method: 'POST',
      body: formData,
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Failed to scan receipt')
    }

    if (typeof data.text !== 'string') {
      throw new Error('Invalid receipt scanning response')
    }

    return { text: data.text }
  } catch (error) {
    console.error('scanReceipt error:', error)

    throw new Error(
      error instanceof Error
        ? error.message
        : 'Unable to scan receipt. Please try again.',
    )
  }
}

export async function matchReceiptText(receiptText: string): Promise<ReceiptIngredient[]> {
  const response = await fetch('/api/ilmu-ai/match-receipt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: receiptText }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Failed to match receipt groceries')
  if (!Array.isArray(data.items)) throw new Error('Invalid grocery matching response')
  return data.items as ReceiptIngredient[]
}

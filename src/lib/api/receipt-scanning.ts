
import type { ReceiptIngredient } from "@/lib/data/types"

// Scan Receipt using AI API
export async function scanReceipt(
  file: File,
): Promise<{
  text: string
  items: ReceiptIngredient[]
}> {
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

    if (!Array.isArray(data.items) || typeof data.text !== 'string') {
      throw new Error('Invalid receipt scanning response')
    }

    return {
      text: data.text,
      items: data.items as ReceiptIngredient[],
    }
  } catch (error) {
    console.error('scanReceipt error:', error)

    throw new Error(
      error instanceof Error
        ? error.message
        : 'Unable to scan receipt. Please try again.',
    )
  }
}

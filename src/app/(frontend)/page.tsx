import DapurMate from '@/components/dapur/DapurMate'
import { getDapurData } from '@/lib/data/dapur-data'

export default async function HomePage() {
  const data = await getDapurData()
  return <DapurMate initialData={data} />
}

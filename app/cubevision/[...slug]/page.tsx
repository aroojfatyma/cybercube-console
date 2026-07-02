import { CubeVisionPlaceholderPage } from "@/components/cubevision-placeholder-page"
import { notFound } from "next/navigation"

export default async function CubeVisionCatchAllPage({
  params,
}: {
  params: Promise<{ slug: string[] }>
}) {
  const { slug } = await params
  if (slug[0] === "correlation") notFound()
  return <CubeVisionPlaceholderPage slug={slug} />
}

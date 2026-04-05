import { CubeVisionPlaceholderPage } from "@/components/cubevision-placeholder-page"

export default async function CubeVisionCatchAllPage({
  params,
}: {
  params: Promise<{ slug: string[] }>
}) {
  const { slug } = await params
  return <CubeVisionPlaceholderPage slug={slug} />
}

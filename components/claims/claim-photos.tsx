import { fileUrl } from '@/lib/api'

export function ClaimPhotos({ photos }: { photos: string[] }) {
  if (photos.length === 0) return null

  return (
    <div className="flex flex-wrap gap-2">
      {photos.map((path) => (
        <a key={path} href={fileUrl(path)} target="_blank" rel="noopener noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={fileUrl(path)} alt="Photo de la réclamation" className="h-20 w-20 rounded-md border object-cover" />
        </a>
      ))}
    </div>
  )
}
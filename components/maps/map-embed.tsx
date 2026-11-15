export function MapEmbed({
  latitude,
  longitude,
  title = "Carte",
  className = "",
  zoom = 15,
}: {
  latitude: number
  longitude: number
  title?: string
  className?: string
  zoom?: number
}) {
  const src = `https://maps.google.com/maps?q=${latitude},${longitude}&z=${zoom}&output=embed`

  return (
    <iframe
      title={title}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      className={`w-full rounded-lg border ${className}`}
      src={src}
      allowFullScreen
    />
  )
}
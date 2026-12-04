import { LoadingMarker } from './LoadingOverlay'

export default function PageNavigationLoader() {
  return (
    <div className="min-h-screen min-h-dvh" aria-busy="true">
      <LoadingMarker />
    </div>
  )
}

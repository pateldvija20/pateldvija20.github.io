import React from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'
import './tabletop/type/type.css'
import TabletopApp from './tabletop/TabletopApp'
import { loadAnalytics } from './analytics'

loadAnalytics()

// The UI inspector is a development tool: it is not in the production bundle.
// src/dev/ is gitignored, so a fresh clone doesn't have it; the glob matches
// nothing then, instead of failing to resolve.
const inspectorModule = import.meta.env.DEV
  ? Object.values(import.meta.glob<{ default: React.ComponentType }>('./dev/Inspector.tsx'))[0]
  : undefined
const Inspector = inspectorModule ? React.lazy(inspectorModule) : null

// The top-down desk is the whole site.
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <TabletopApp />
    {Inspector ? (
      <React.Suspense fallback={null}>
        <Inspector />
      </React.Suspense>
    ) : null}
  </React.StrictMode>,
)

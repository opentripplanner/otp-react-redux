import { connect } from 'react-redux'
import { Stop } from '@opentripplanner/types'
import StopsOverlay from '@opentripplanner/stops-overlay'

import * as apiActions from '../../actions/api'
import * as mapActions from '../../actions/map'
import * as uiActions from '../../actions/ui'
import { AppReduxState } from '../../util/state-types'
import { MainPanelContent } from '../../actions/ui-constants'
import { Pattern } from '../util/types'

function isFlexFixedStop(s: Stop) {
  const { geoJson } = s.geometries || {}
  return geoJson && 'geometries' in geoJson
    ? geoJson.geometries?.[0]?.type === 'Point'
    : false
}

function indexFixedStops(pattern: Pattern, stopsById: Record<string, Stop>) {
  pattern.stops
    ?.filter(isFlexFixedStop)
    ?.forEach((s: Stop) => (stopsById[s.id] = s))
}

// connect to the redux store

const mapStateToProps = (state: AppReduxState) => {
  const { highlightedStop, mainPanelContent, viewedRoute } = state.otp.ui
  const { patternId, routeId } = viewedRoute || {}
  // FIXME: What type to use here? We don't have one that matches for Pattern.
  const { patterns, v2 }: { patterns: Record<string, Pattern>; v2: boolean } =
    state.otp.transitIndex.routes?.[routeId] || {}

  let minZoom = 15
  let stops = []

  if (
    (mainPanelContent === MainPanelContent.ROUTE_VIEWER ||
      mainPanelContent === MainPanelContent.PATTERN_VIEWER) &&
    patterns
  ) {
    // Avoid duplicates.
    const stopsById: Record<string, Stop> = {}
    // Display stops for the selected pattern for a route.
    // If a flex route is being shown, only show fixed stops (flex zones should be shown as their own tile layer).
    if (v2 && !patternId) {
      Object.values(patterns).forEach((p) => indexFixedStops(p, stopsById))
    } else if (patternId) {
      indexFixedStops(patterns?.[patternId], stopsById)
    }

    stops = Object.values(stopsById)

    // Override the minimum zoom so that the stops appear even if zoomed out
    minZoom = 2
  } else {
    // Display all stops if no route is shown.
    stops = state.otp.overlay.transit.stops
  }

  const highlightedStopColor = getComputedStyle(
    document.documentElement
  ).getPropertyValue('--main-base-color')

  return {
    highlightedStop,
    highlightedStopColor,
    minZoom,
    stops
  }
}

const mapDispatchToProps = {
  refreshStops: apiActions.findStopsWithinBBox,
  setLocation: mapActions.setLocation,
  setViewedStop: uiActions.setViewedStop
}

export default connect(mapStateToProps, mapDispatchToProps)(StopsOverlay)

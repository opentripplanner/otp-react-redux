import { connect } from 'react-redux'
import StopsOverlay from '@opentripplanner/stops-overlay'

import * as apiActions from '../../actions/api'
import * as mapActions from '../../actions/map'
import * as uiActions from '../../actions/ui'
import { AppReduxState } from '../../util/state-types'

// connect to the redux store

const mapStateToProps = (state: AppReduxState) => {
  const { highlightedStop } = state.otp.ui

  const highlightedStopColor = getComputedStyle(
    document.documentElement
  ).getPropertyValue('--main-base-color')

  return {
    highlightedStop,
    highlightedStopColor,
    minZoom: 15,
    // Display all stops if no route is shown.
    // Stops are fetched using refreshStops only if the visible prop is set to true (see OTP-UI source).
    stops: state.otp.overlay.transit.stops
  }
}

const mapDispatchToProps = {
  refreshStops: apiActions.findStopsWithinBBox,
  setLocation: mapActions.setLocation,
  setViewedStop: uiActions.setViewedStop
}

export default connect(mapStateToProps, mapDispatchToProps)(StopsOverlay)

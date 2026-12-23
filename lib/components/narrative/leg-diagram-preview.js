import { connect } from 'react-redux'
import LegDiagramPreviewLayout from '@opentripplanner/itinerary-body/esm/AccessLegBody/leg-diagram-preview'

import { setLegDiagram } from '../../actions/map'

// Connect to the redux store

const mapStateToProps = (state) => {
  return {
    diagramVisible: state.otp.ui.diagramLeg,
    showElevationProfile: Boolean(state.otp.config.elevationProfile)
  }
}

const mapDispatchToProps = {
  setLegDiagram
}

export default connect(
  mapStateToProps,
  mapDispatchToProps
)(LegDiagramPreviewLayout)

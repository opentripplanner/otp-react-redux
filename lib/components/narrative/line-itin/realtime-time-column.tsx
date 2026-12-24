import { FormattedTime } from 'react-intl'
import { Leg } from '@opentripplanner/types'
import coreUtils from '@opentripplanner/core-utils'
import React, { ReactElement } from 'react'
import styled from 'styled-components'

import RealtimeStatusLabel, {
  DelayText,
  MainContent
} from '../../viewers/realtime-status-label'

const { isFlex, isTransitLeg } = coreUtils.itinerary

interface Props {
  isDestination: boolean
  leg: Leg
}

const StyledStatusLabel = styled(RealtimeStatusLabel)`
  ${MainContent} {
    font-size: 80%;
    line-height: 1em;
  }
  ${DelayText} {
    display: block;
  }
`
/**
 * This component displays the scheduled departure/arrival time for a leg,
 * and, for transit legs, displays any delays or earliness where applicable.
 */
function RealtimeTimeColumn({ isDestination, leg }: Props): ReactElement {
  if (typeof leg.startTime === 'string') {
    return <></>
  }

  const timeMillis = isDestination ? leg.endTime : leg.startTime
  const isRealtimeTransitLeg =
    !isDestination && isTransitLeg(leg) && leg.realTime

  // For non-transit legs show only the scheduled time.
  if (!isTransitLeg(leg)) {
    return (
      <div>
        <FormattedTime timeStyle="short" value={timeMillis} />
      </div>
    )
  }

  const delaySeconds = isDestination ? leg.arrivalDelay : leg.departureDelay
  const originalTimeMillis = timeMillis - delaySeconds * 1000

  return (
    <StyledStatusLabel
      delay={delaySeconds}
      isFlex={isFlex(leg)}
      isRealtime={isRealtimeTransitLeg}
      originalTime={originalTimeMillis}
      time={timeMillis}
    />
  )
}

export default RealtimeTimeColumn

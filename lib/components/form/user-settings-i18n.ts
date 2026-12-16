import { IntlShape } from 'react-intl'
import { Location, PlanModesInput } from '@opentripplanner/types'
import coreUtils from '@opentripplanner/core-utils'

import { getFormattedPlaces, renderCoordinates } from '../../util/i18n'
import {
  PlanConnectionQueryParams,
  PlanLabeledLocationInput
} from '../util/types'
import { UserSavedLocation } from '../user/types'

const { isTransit, toSentenceCase } = coreUtils.itinerary
const { matchLatLon } = coreUtils.map

/**
 * Method to only strip everything after a comma if a name is getting split off,
 * rather than numbers. This allows us to avoid only rendering the latitude
 */
function stripAllButNameOfAddress(string?: string): string | undefined {
  if (typeof string !== 'string') return string

  // If string contains any letters, split the string!
  if (/[a-zA-Z]/g.test(string)) {
    return string.split(',')[0]
  }
  return string
}

/**
 * Finds the friendly label for a location. For instance, if an address corresponds to "home",
 * then the address is replaced with "home" or its equivalent in the user's language.
 * If the location or a matching one in the list of users locations contains a location name and address,
 * remove the address part.
 */
function getLocationFriendlyLabel(
  intl: IntlShape,
  location: PlanLabeledLocationInput,
  locations: UserSavedLocation[] = []
): string | undefined {
  const locationTypes = ['home', 'work', 'suggested']
  const { latitude: lat, longitude: lon } = location.location.coordinate

  const match = locations.find((l) =>
    matchLatLon({ lat: l.lat || 0, lon: l.lon || 0 }, { lat, lon })
  )
  return match && locationTypes.indexOf(match.type || '') !== -1
    ? getFormattedPlaces(match.type, intl)
    : match
    ? `${match.name} (${stripAllButNameOfAddress(match.address)})`
    : stripAllButNameOfAddress(location.label)
}

/**
 * Generates a default label if none was provided.
 */
function setPlaceLabelIfNull(place: PlanLabeledLocationInput, intl: IntlShape) {
  if (!place.label) {
    const { latitude: lat, longitude: lon } = place.location.coordinate
    place.label = intl.formatMessage(
      { id: 'common.coordinates' },
      renderCoordinates(intl, { lat, lon })
    )
  }
}

/**
 * Helper to add a nullable list to another list.
 */
function addModes(modeList: string[], modesToAdd: string[] | null | undefined) {
  if (modesToAdd) modeList.push(...modesToAdd)
}

/**
 * Assembles the modes from the planConnection modes parameter into a comma-separated list.
 */
export function getQueryModes(requestModes: PlanModesInput): string[] {
  const modes: string[] = []
  if (requestModes) {
    addModes(modes, requestModes.direct)

    const transitInput = requestModes.transit
    if (transitInput) {
      addModes(modes, transitInput.access)
      addModes(modes, transitInput.egress)
      addModes(modes, transitInput.transfer)

      if (transitInput.transit) {
        modes.push(...transitInput.transit.map(({ mode }) => mode))
      }
    }
  }

  return modes
}

/**
 * Gets a friendly one-line string to summarize the query, typically in the form:
 * "Transit from Big Supermarket to home", or "Walk from work to 30.456, -84.002"
 */
export function summarizeQuery(
  query: PlanConnectionQueryParams,
  intl: IntlShape,
  locations: UserSavedLocation[] = []
): string {
  const { destination, modesList, origin } = query
  if (!origin || !destination) return ''
  setPlaceLabelIfNull(origin, intl)
  setPlaceLabelIfNull(destination, intl)

  const from = getLocationFriendlyLabel(intl, origin, locations)
  const to = getLocationFriendlyLabel(intl, destination, locations)

  const modeArray = [...(modesList || [])]
  const mode = modeArray.find(isTransit)
    ? intl.formatMessage({ id: 'common.modes.transit' })
    : toSentenceCase(intl.formatList(modeArray, { type: 'disjunction' }))

  return intl.formatMessage(
    { id: 'components.UserSettings.recentSearchSummary' },
    { from, mode, to }
  )
}

/**
 * Converts a PlanLabeledLocationInput into a classic from/to location
 */
export function toQueryLocation({
  label,
  location
}: PlanLabeledLocationInput): Location {
  return {
    lat: location.coordinate.latitude,
    lon: location.coordinate.longitude,
    name: label
  }
}

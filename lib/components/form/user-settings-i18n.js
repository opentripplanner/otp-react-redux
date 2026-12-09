import coreUtils from '@opentripplanner/core-utils'

import { getFormattedPlaces, renderCoordinates } from '../../util/i18n'

const { hasTransit, toSentenceCase } = coreUtils.itinerary
const { matchLatLon } = coreUtils.map

// TODO: move to otp-ui/packages/core-utils/src/query.js

/**
 * Method to only strip everything after a comma if a name is getting split off,
 * rather than numbers. This allows us to avoid only rendering the latitude
 */
function stripAllButNameOfAddress(string) {
  if (typeof string !== 'string') return string

  // If string contains any letters, split the string!
  if (/[a-zA-Z]/g.test(string)) {
    return string.split(',')[0]
  }
  return string
}

/**
 * Version of summarizeQuery and helper function that supports i18n.
 * FIXME: replace when the original does support i18n.
 */
function findLocationType(
  intl,
  location,
  locations = [],
  types = ['home', 'work', 'suggested']
) {
  const match = locations.find((l) => matchLatLon(l, location))
  return match && types.indexOf(match.type) !== -1
    ? getFormattedPlaces(match.type, intl)
    : null
}
function findCustomLocationShortName(location, locations = []) {
  const match = locations.find((l) => matchLatLon(l, location))
  return match && !(match.type === 'home' || match.type === 'work')
    ? `${match.name} (${stripAllButNameOfAddress(match.address)})`
    : null
}
export function summarizeQuery(query, intl, locations = []) {
  if (!query.origin || !query.destination) return ''
  if (!query.origin.label) {
    const { latitude: lat, longitude: lon } = query.origin.location.coordinates
    query.origin.label = intl.formatMessage(
      { id: 'common.coordinates' },
      renderCoordinates(intl, { lat, lon })
    )
  }
  if (!query.destination.label) {
    const { latitude: lat, longitude: lon } =
      query.destination.location.coordinates
    query.destination.label = intl.formatMessage(
      { id: 'common.coordinates' },
      renderCoordinates(intl, { lat, lon })
    )
  }

  const modes = Array.isArray(query.modes)
    ? query.modes
        ?.map(
          ({ mode, qualifier }) => `${mode}${qualifier ? `_${qualifier}` : ''}`
        )
        .join(',') || ''
    : ''
  const from =
    findLocationType(intl, query.from, locations) ||
    findCustomLocationShortName(query.from, locations) ||
    stripAllButNameOfAddress(query.origin.label)
  const to =
    findLocationType(intl, query.to, locations) ||
    findCustomLocationShortName(query.to, locations) ||
    stripAllButNameOfAddress(query.destination.label)
  const mode = hasTransit(modes)
    ? intl.formatMessage({ id: 'common.modes.transit' })
    : toSentenceCase(modes)
  return intl.formatMessage(
    { id: 'components.UserSettings.recentSearchSummary' },
    { from, mode, to }
  )
}

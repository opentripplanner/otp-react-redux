import { convertModeSettingValue } from '@opentripplanner/trip-form'
import {
  ModeButtonDefinition,
  ModeSetting,
  ModeSettingValues,
  TransportMode
} from '@opentripplanner/types'
import { toDate } from 'date-fns-tz'
import coreUtils from '@opentripplanner/core-utils'
import qs from 'qs'

import { AppConfig } from './config-types'
import { AppReduxState } from './state-types'

const { getUrlParams } = coreUtils.query
const { getCurrentDate, getCurrentTime } = coreUtils.time

export const SERVICE_BREAK = '03:30'

/**
 * Generates a record of all mode setting keys and their values from (in order of priority):
 * URL Search Params, Initial Value, and default from definition.
 * @param urlSearchParams URL Search Parameters containing mode setting values
 * @param modeSettingDefinitions Complete listing of mode setting definitions with defaults
 * @param initalStateValues Initial state values
 * @returns Record of mode setting keys and their values
 */
export const generateModeSettingValues = (
  urlSearchParams: URLSearchParams,
  modeSettingDefinitions: ModeSetting[],
  initalStateValues: ModeSettingValues
): ModeSettingValues => {
  // Get mode setting values from the url, or initial state config, or default value in definition
  const modeSettingValues = modeSettingDefinitions?.reduce<ModeSettingValues>(
    (acc, setting) => {
      const fromUrl = urlSearchParams.get(setting.key)
      acc[setting.key] = fromUrl
        ? convertModeSettingValue(setting, fromUrl)
        : initalStateValues?.[setting.key] ?? setting.default ?? ''
      return acc
    },
    {}
  )

  return modeSettingValues
}

/** Gets a zoned time object for 03:30 am for the specified date and timezone. */
export function getServiceStart(
  date: string | number | Date,
  timeZone: string
): Date {
  return toDate(`${date} ${SERVICE_BREAK}`, { timeZone })
}

/**
 * Helper function to add/modify/remove parameters from the URL bar
 * while preserving the other ones.
 */
export function combineQueryParams(
  addedParams?: Record<string, unknown>,
  droppedParams?: string[]
): string {
  const search = {
    ...getUrlParams(),
    ...addedParams
  }
  if (droppedParams) {
    droppedParams.forEach((key) => (search[key] = null))
  }

  return qs.stringify(search, {
    addQueryPrefix: true,
    arrayFormat: 'repeat',
    skipNulls: true
  })
}

/** Get the default number of itineraries to display for a search */
export function getDefaultNumItineraries(config: AppConfig): number {
  return config.modes?.numItineraries || 3 // instead of 7 per apiV2 if no limit defined in config
}

/** Gets the default URL params when reinitializing search */
export function getDefaultQuery(config: AppConfig) {
  return {
    date: getCurrentDate(),
    departArrive: 'NOW',
    // TODO: Rework the crash-related params below so we can remove them.
    intermediatePlaces: [], // required to avoid crash
    mode: 'WALK,TRANSIT', // obsolete but required to avoid crash
    numItineraries: getDefaultNumItineraries(config),
    routingType: 'ITINERARY', // obsolete but required to avoid crash
    time: getCurrentTime()
  }
}

/**
 * Returns default trip settings
 * @param state App state
 * @param initialState Mode setting values from the config
 * @returns Either the user's configured trip defaults, or if none are available, then the defaults from config
 */
export function getDefaultModeSettingValues(
  state: AppReduxState
): ModeSettingValues {
  const userSavedTripDefaults = state.user?.loggedInUser?.userSavedTripDefaults
  const initialState = state.otp.config.modes.initialState?.modeSettingValues
  const defaultModeSettings = initialState ?? {}
  if (userSavedTripDefaults) {
    const userSavedModeSettings = JSON.parse(userSavedTripDefaults)
    return userSavedModeSettings ?? defaultModeSettings
  } else {
    return defaultModeSettings
  }
}

export function getDefaultModeButtons(state: AppReduxState): string[] {
  const userSavedTripDefaults = state.user?.loggedInUser?.userSavedTripDefaults
  const initialState = state.otp.config.modes.initialState?.enabledModeButtons
  const defaultModeButtons = initialState ?? []
  if (userSavedTripDefaults) {
    const userSavedModes = JSON.parse(userSavedTripDefaults)
      .mode?.split(',')
      .map((x: string) => x.toLowerCase())
    return userSavedModes ?? defaultModeButtons
  } else {
    return defaultModeButtons
  }
}

interface TransportModeConfig extends TransportMode {
  requiredModeButtonKey?: string
}

interface ModeButtonDefinitionConfig extends ModeButtonDefinition {
  modes?: TransportModeConfig[]
}

/**
 * Aggregates all the modes from the input mode button definitions
 * Should probably filter unique values, but it's not possible with a Set due to them being objects
 * @param modeButtonDefinitions Array of mode buttons
 * @returns All the (unique) modes from the buttons
 */
export function aggregateModes(
  modeButtonDefinitions: ModeButtonDefinitionConfig[]
): TransportModeConfig[] {
  const buttonKeys = (modeButtonDefinitions || []).map((mb) => mb.key)
  return modeButtonDefinitions.reduce<Array<TransportModeConfig>>(
    (array, combo) => {
      combo?.modes?.forEach((mode) => {
        if (
          !mode.requiredModeButtonKey ||
          buttonKeys.includes(mode.requiredModeButtonKey)
        ) {
          array.push(mode)
        }
      })
      return array
    },
    new Array<TransportMode>()
  )
}

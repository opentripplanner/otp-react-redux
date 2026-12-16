import {
  Agency,
  MapLocationActionArg,
  Place,
  PlanModesInput,
  Route,
  Stop
} from '@opentripplanner/types'
import { MapRef } from 'react-map-gl/maplibre'

export interface StopTimeTrip {
  blockId?: string
  id: string
}

export interface StopTime {
  departureDelay?: number
  headsign: string
  id?: string
  name?: string
  pattern: Pattern
  realtimeDeparture?: number
  realtimeState?: string
  scheduledDeparture: number
  serviceDay: number
  times: Time[]
  trip: StopTimeTrip
}

export interface StopListEntry {
  name: string
  realtimeDeparture?: number
  scheduledDeparture?: number
  stopId: string
}

export interface TripStopTime {
  scheduledDeparture: number
  stop: Stop
}

export interface Pattern {
  desc: string
  // Some agencies send explicit `null` headsigns.
  headsign: string | null
  id: string
  patternGeometry?: {
    length: number
    points: string
  }
  route: Route
  stops?: Stop[]
}

export interface Time {
  arrivalDelay: number
  continuousDropOff: number
  continuousPickup: number
  departureDelay: number
  headsign: string
  realtime: boolean
  realtimeArrival: number
  realtimeDeparture: number
  realtimeState: 'SCHEDULED' | 'UPDATED' | 'CANCELED' | 'ADDED'
  scheduledArrival: number
  scheduledDeparture: number
  serviceAreaRadius: number
  serviceDay: number
  stopCount: number
  stopId: string
  stopIndex: number
  timepoint: boolean
  tripId: string
}

export interface ViewedRouteState {
  patternId?: string | null
  routeId: string | null
}

export interface RouteVehicle {
  patternId: string
}

export interface PatternStopTime {
  pattern: Pattern
  stoptimes: StopTime[]
}

// FIXME: add to OTP-UI types
interface AgencyWithGtfsId extends Agency {
  gtfsId: string
}

// FIXME: add to OTP-UI types
export interface RouteWithAgencyGtfsId extends Route {
  agency: AgencyWithGtfsId
}

export interface StopData extends Place {
  code?: string
  fetchStatus: number
  gtfsId?: string
  routes?: RouteWithAgencyGtfsId[]
  stoptimesForPatterns?: PatternStopTime[]
}

// Routes have many properties beside id, but none of these are guaranteed.
export interface ViewedRouteObject extends Route {
  patterns?: Record<string, Pattern>
  pending?: boolean
  url?: string
  vehicles?: RouteVehicle[]
}

export type SetViewedRouteHandler = (route?: ViewedRouteState) => void

export type SetViewedStopHandler = (payload: Stop | null) => void

export type SetLocationHandler = (payload: MapLocationActionArg) => void

export type ZoomToPlaceHandler = (
  map?: MapRef,
  place?: { lat: number; lon: number },
  zoom?: number
) => void

export type QueryParamChangeHandler = (event: any) => void

export interface TimetableDataParams {
  /** The desired service date for the timetable, as a string in the format yyyy-MM-dd */
  date: string
  /** The GTFS ID of the route for which a timetable is being fetched */
  routeGtfsId: string
}

export interface PlanLocationInput {
  coordinate: {
    latitude: number
    longitude: number
  }
}

export interface PlanLabeledLocationInput {
  label?: string
  location: PlanLocationInput
}

export interface PlanConnectionQueryParams {
  destination: PlanLabeledLocationInput
  modes: PlanModesInput
  // modesSet is only used in OTP-RR.
  modesSet: Set<string>
  origin: PlanLabeledLocationInput
  // Add other fields as needed.
}

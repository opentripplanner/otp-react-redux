/* eslint-disable react/prop-types */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
import { connect } from 'react-redux'
import {
  ControlPosition,
  GeolocateControl,
  NavigationControl
} from 'react-map-gl/maplibre'
import { getCurrentDate } from '@opentripplanner/core-utils/lib/time'
import { injectIntl, IntlShape } from 'react-intl'
import { Itinerary } from '@opentripplanner/types'
import {
  RentalVehicle,
  VehicleRentalStation
} from '@opentripplanner/types/otp2'
import BaseMap from '@opentripplanner/base-map'
import generateOTP2TileLayers from '@opentripplanner/otp2-tile-overlay'
import React, { Component } from 'react'
import styled from 'styled-components'

import { AppConfig, MapConfig } from '../../util/config-types'
import {
  assembleBasePath,
  bikeRentalQuery,
  carRentalQuery,
  findAreaStopAgencies,
  findFeeds,
  findStopTimesForStop,
  getStopClosures,
  rentalVehicleQuery
} from '../../actions/api'
import { ComponentContext } from '../../util/contexts'
import { getActiveItinerary, getActiveSearch } from '../../util/state'
import {
  getCurrentPosition,
  GetCurrentPositionFunction
} from '../../actions/location'
import { MainPanelContent } from '../../actions/ui-constants'
import { setLocation, setMapPopupLocationAndGeocode } from '../../actions/map'
import { SetLocationHandler, SetViewedStopHandler } from '../util/types'
import { setViewedStop } from '../../actions/ui'
import { updateOverlayVisibility } from '../../actions/config'
import TransitOperatorIcons from '../util/connected-transit-operator-icons'

import ElevationPointMarker from './elevation-point-marker'
import EndpointsOverlay from './connected-endpoints-overlay'
import GeoJsonLayer from './connected-geojson-layer'
import ItinSummaryOverlay from './itinerary-summary-overlay'
import NearbyViewDotOverlay from './nearby-view-dot-overlay'
import ParkAndRideOverlay from './connected-park-and-ride-overlay'
import PointPopup from './point-popup'
import RoutePreviewOverlay from './route-preview-overlay'
import RouteViewerOverlay from './connected-route-viewer-overlay'
import RouteViewerStopsOverlay from './connected-route-viewer-stops-overlay'
import StopsOverlay from './connected-stops-overlay'
import TransitiveOverlay from './connected-transitive-overlay'
import TransitVehicleOverlay from './connected-transit-vehicle-overlay'
import TripViewerOverlay from './connected-trip-viewer-overlay'
import VehicleRentalOverlay from './connected-vehicle-rental-overlay'
import withMap from './with-map'

const MapContainer = styled.div<{ hideLayerFilters: boolean }>`
  height: 100%;
  width: 100%;

  .map {
    height: 100%;
    width: 100%;
  }

  * {
    box-sizing: unset;
  }

  .maplibregl-popup-content {
    border-radius: 10px;
    box-shadow: 0 3px 14px 4px rgb(0 0 0 / 20%);
  }

  // If we're using filtering in the nearby view, hide the toggleable layers so there's no confusion.
  ul.layers-list {
    visibility: ${(props) => (props.hideLayerFilters ? 'hidden' : 'visible')};
  }
`
/**
 * Get the configured display names for the specified company ids.
 */
function getCompanyNames(companyIds, config, intl) {
  return intl.formatList(
    (companyIds || []).map(
      (id) =>
        config.companies?.find((company) => company.id === id)?.label || id
    ),
    { type: 'conjunction' }
  )
}

/**
 * Determines the localized name of a map layer by its type.
 */
// eslint-disable-next-line complexity
function getLayerName(overlay, config, intl) {
  const { companies, name, type } = overlay

  // HACK: Support for street/satellite configs that use the name.
  switch (name) {
    case 'Streets':
      return intl.formatMessage({ id: 'components.MapLayers.streets' })
    case 'Satellite':
      return intl.formatMessage({ id: 'components.MapLayers.satellite' })
    case 'Stops':
      return intl.formatMessage({ id: 'components.MapLayers.stops' })
    default:
      if (name) return name
  }

  // If overlay.name is not specified, use the type to determine the name.
  switch (type) {
    case 'streets':
      return intl.formatMessage({ id: 'components.MapLayers.streets' })
    case 'satellite':
      return intl.formatMessage({ id: 'components.MapLayers.satellite' })
    case 'bike-rental':
    case 'otp2-bike-rental':
    case 'rentalStations':
      return intl.formatMessage(
        { id: 'components.MapLayers.bike-rental' },
        {
          companies: getCompanyNames(companies, config, intl)
        }
      )
    case 'car-rental':
      return intl.formatMessage({ id: 'components.MapLayers.car-rental' })
    case 'micromobility-rental':
    case 'otp2-micromobility-rental':
      return intl.formatMessage(
        {
          id: 'components.MapLayers.micromobility-rental'
        },
        {
          companies: getCompanyNames(companies, config, intl)
        }
      )
    case 'park-and-ride':
      return intl.formatMessage({ id: 'components.MapLayers.park-and-ride' })
    case 'stops':
      return intl.formatMessage({ id: 'components.MapLayers.stops' })
    case 'stations':
      return intl.formatMessage({ id: 'components.MapLayers.stations' })
    case 'rentalVehicles':
      if (overlay.network)
        return getCompanyNames([overlay.network], config, intl)

      return intl.formatMessage({ id: 'components.MapLayers.shared-vehicles' })
    case 'otp2':
      // The otp2 type will result in multiple layers, so don't show a warning.
      return type
    default:
      console.warn(`No name found for overlay type ${type}.`)
      return type
  }
}

interface DefaultMapProps {
  bikeRentalQuery: () => void
  bikeRentalStations: VehicleRentalStation[]
  carRentalQuery: () => void
  carRentalStations: VehicleRentalStation[]
  closedStops?: Set<string>
  config: AppConfig
  getCurrentPosition: GetCurrentPositionFunction
  intl: IntlShape
  itinerary: Itinerary
  mapConfig: MapConfig
  nearbyViewActive: boolean
  onClickLayerSelector?: () => void
  overrideNavigationControlPosition?: ControlPosition
  pending: boolean
  rentalVehicleQuery: () => void
  rentalVehicles: RentalVehicle[]
  setLocation: SetLocationHandler
  setViewedStop: SetViewedStopHandler
  viewedRouteStops: string[]
}

class DefaultMap extends Component<DefaultMapProps> {
  static contextType = ComponentContext

  constructor(props: DefaultMapProps) {
    super(props)
    // We have to maintain the map state because the underlying map also (incorrectly?) uses a state.
    // Not maintaining a state causes re-renders to the map's configured coordinates.
    const {
      initLat: lat = null,
      initLon: lon = null,
      initZoom: zoom = 13
    } = props.mapConfig || {}
    this.state = {
      lat,
      lon,
      mapLoad: false,
      zoom
    }
    this.geolocateControlRef = React.createRef<maplibregl.GeolocateControl>()
    this.baseMapRef = React.createRef<maplibregl.Map>()
  }

  getNearbyViewFilteredOverlays = () => {
    const { activeNearbyFilters, mapConfig, nearbyFilters } = this.props
    const { overlays } = mapConfig
    if (!nearbyFilters) return overlays
    const nearbyViewFilteredOverlays = overlays
      ?.filter((overlay) =>
        overlay.cardType ? activeNearbyFilters[overlay.cardType] : true
      )
      .map((overlay) => {
        if (overlay.layers) {
          return {
            ...overlay,
            layers: overlay?.layers?.filter(
              (layer) => activeNearbyFilters[layer.cardType]
            )
          }
        }
        return overlay
      })
    return nearbyViewFilteredOverlays
  }

  // Generate operator logos to pass through OTP tile layer to map-popup
  getEntityPrefix = (entity) => {
    // If this is a stop area (flex/microtransit zone), directly get the feed/agency/operator from the gtfsId field
    // (There are no OTP stop times in area stops.)
    if (entity.sourceLayer === 'areaStops') {
      this.props.findAreaStopAgencies({
        stopId: entity.gtfsId,
        stopName: entity.name
      })
      return <TransitOperatorIcons stopId={entity.gtfsId} />
    }

    // In the case that we are dealing with a station, use the first stop of the station
    const firstStopOfStationId = entity.stops
      ? JSON.parse(entity.stops)[0]
      : false

    const stopId = firstStopOfStationId || entity.gtfsId
    this.props.findStopTimesForStop({
      date: getCurrentDate(),
      stopId
    })
    return <TransitOperatorIcons stopId={stopId} />
  }

  /**
   * Checks whether the modes have changed between old and new queries and
   * whether to update the map overlays accordingly (e.g., to show rental vehicle
   * options on the map).
   *
   * Note: This functionality only works for the tabbed interface,
   * as that UI mode sets the access mode and company in the query params.
   * TODO: Implement for the batch interface.
   */
  // eslint-disable-next-line complexity
  _handleQueryChange = (oldQuery, newQuery) => {
    const { overlays = [] } = this.props.mapConfig || {}
    if (oldQuery.mode) {
      // Determine any added/removed modes
      const oldModes = oldQuery.mode.split(',')
      const newModes = newQuery.mode.split(',')
      const removed = oldModes.filter((m) => !newModes.includes(m))
      const added = newModes.filter((m) => !oldModes.includes(m))
      const overlayVisibility = []
      for (const oConfig of overlays) {
        if (!oConfig.modes || oConfig.modes.length !== 1) continue
        // TODO: support multi-mode overlays
        const overlayMode = oConfig.modes[0]

        if (
          (overlayMode === 'CAR_RENT' ||
            overlayMode === 'CAR_HAIL' ||
            overlayMode === 'MICROMOBILITY_RENT' ||
            overlayMode === 'SCOOTER') &&
          oConfig.companies
        ) {
          // Special handling for company-based mode overlays (e.g. carshare, car-hail)
          const overlayCompany = oConfig.companies[0] // TODO: handle multi-company overlays
          if (added.includes(overlayMode)) {
            // Company-based mode was just selected; enable overlay iff overlay's company is active
            if (newQuery.companies?.includes(overlayCompany)) {
              overlayVisibility.push({
                overlay: oConfig,
                visible: true
              })
            }
          } else if (removed.includes(overlayMode)) {
            // Company-based mode was just deselected; disable overlay (regardless of company)
            overlayVisibility.push({
              overlay: oConfig,
              visible: false
            })
          } else if (
            newModes.includes(overlayMode) &&
            oldQuery.companies !== newQuery.companies
          ) {
            // Company-based mode remains selected but companies change
            overlayVisibility.push({
              overlay: oConfig,
              visible: newQuery.companies.includes(overlayCompany)
            })
          }
        } else {
          // Default handling for other modes
          if (added.includes(overlayMode)) {
            overlayVisibility.push({
              overlay: oConfig,
              visible: true
            })
          }
          if (removed.includes(overlayMode)) {
            overlayVisibility.push({
              overlay: oConfig,
              visible: false
            })
          }
        }
      }

      // Only trigger update action if there are overlays to update.
      if (overlayVisibility.length > 0) {
        this.props.updateOverlayVisibility(overlayVisibility)
      }
    }
  }

  onMapClick = (e) => {
    this.props.setMapPopupLocationAndGeocode(e)
  }

  componentDidMount() {
    // HACK: Set state lat and lon to null to prevent re-rendering of the
    // underlying OTP-UI map.
    this.setState({
      lat: null,
      lon: null
    })

    // Fetch feeds in the background
    this.props.findFeeds()
    // Load the current closed stops into state for usage throughout UI (map popup, nearby view)
    this.props.getStopClosures(new Date())
  }

  componentDidUpdate(prevProps) {
    const { currentPositionError } = this.props
    // Check if any overlays should be toggled due to mode change
    this._handleQueryChange(prevProps.query, this.props.query)

    // HACK: react-map-gl's GeolocateControl doesn't always accurately reflect that the user has blocked their location, so if we know we don't have access, trigger the button in the background to update the UI to disabled.
    currentPositionError?.code === 1 &&
      this.state.mapLoad &&
      // After the map has loaded, give the GeolocateControl a sec to render.
      setTimeout(() => this.geolocateControlRef.current?.trigger(), 10)
  }

  render() {
    const {
      bikeRentalQuery,
      bikeRentalStations,
      carRentalQuery,
      carRentalStations,
      closedStops,
      config,
      feeds,
      getCurrentPosition,
      intl,
      itinerary,
      mapConfig,
      nearbyFilters,
      nearbyViewActive,
      onClickLayerSelector,
      overrideNavigationControlPosition,
      pending,
      rentalVehicleQuery,
      rentalVehicles,
      setLocation,
      setViewedStop,
      viewedRouteStops
    } = this.props
    const { getCustomMapOverlays, getTransitiveRouteLabel, ModeIcon } =
      this.context
    const {
      baseLayers,
      maxZoom,
      navigationControlPosition,
      overlays,
      showViewStopInPopup = true
    } = mapConfig || {}
    const { lat, lon, zoom } = this.state
    const vectorTilesEndpoint = `${assembleBasePath(config)}${
      config.api?.path
    }/vectorTiles`

    const bikeStationsAndFloatingBikes = [
      ...bikeRentalStations,
      ...rentalVehicles.filter(
        (station) => station.vehicleType?.formFactor === 'BICYCLE'
      )
    ]

    const scooters = rentalVehicles.filter(
      (vehicle) => vehicle.vehicleType?.formFactor === 'SCOOTER'
    )

    const micromobility = rentalVehicles.filter(
      (vehicle) =>
        vehicle.vehicleType && vehicle.vehicleType.formFactor !== 'CAR'
    )

    const baseLayersWithNames = baseLayers?.map((baseLayer) => ({
      ...baseLayer,
      name: getLayerName(baseLayer, config, intl)
    }))
    const baseLayerUrls = baseLayersWithNames?.map((bl) => bl.url)
    const baseLayerNames = baseLayersWithNames?.map((bl) => bl.name)

    const routeBasedTransitVehicleOverlayNameOverride =
      overlays?.find((o) => o.type === 'vehicles-one-route') || undefined

    const visibleOverlays = nearbyViewActive
      ? this.getNearbyViewFilteredOverlays()
      : overlays

    return (
      <MapContainer
        className="percy-hide"
        hideLayerFilters={nearbyViewActive && nearbyFilters}
      >
        <BaseMap
          baseLayer={
            baseLayerUrls?.length > 1 ? baseLayerUrls : baseLayerUrls?.[0]
          }
          baseLayerNames={baseLayerNames}
          center={[lat, lon]}
          innerRef={this.baseMapRef}
          mapLibreProps={{
            onLoad: () => {
              // Once this map has loaded, we subtly trigger the geolocate control to update its state.
              return this.setState({ mapLoad: true })
            },
            reuseMaps: true
          }}
          maxZoom={maxZoom}
          onClickLayerSelector={onClickLayerSelector}
          // In Leaflet, this was an onclick handler. Creating a click handler in
          // MapLibreGL would require writing a custom event handler for all mouse events
          onContextMenu={this.onMapClick}
          showEverything={nearbyViewActive}
          zoom={zoom}
        >
          <PointPopup />
          <NearbyViewDotOverlay />
          <ItinSummaryOverlay />
          <RoutePreviewOverlay />
          {/* The default overlays */}
          <EndpointsOverlay />
          <RouteViewerOverlay />
          <RouteViewerStopsOverlay />
          <TransitVehicleOverlay
            id={routeBasedTransitVehicleOverlayNameOverride?.name}
            key={routeBasedTransitVehicleOverlayNameOverride?.name}
            ModeIcon={ModeIcon}
            name={routeBasedTransitVehicleOverlayNameOverride?.name}
            visible={
              routeBasedTransitVehicleOverlayNameOverride?.initiallyVisible
            }
          />
          <GeolocateControl
            onGeolocate={() => {
              getCurrentPosition(intl)
            }}
            position="top-left"
            ref={this.geolocateControlRef}
          />
          <TransitiveOverlay
            getTransitiveRouteLabel={getTransitiveRouteLabel}
            mapRef={this.baseMapRef}
          />
          <TripViewerOverlay />
          <ElevationPointMarker />

          {/* The configurable overlays */}
          {visibleOverlays?.map((overlayConfig, k) => {
            const namedLayerProps = {
              ...overlayConfig,
              id: k,
              key: k,
              name: getLayerName(overlayConfig, config, intl)
            }
            switch (overlayConfig.type) {
              case 'geojson':
                return (
                  <GeoJsonLayer {...namedLayerProps} url={overlayConfig.url} />
                )
              case 'bike-rental':
                return (
                  <VehicleRentalOverlay
                    {...namedLayerProps}
                    entities={bikeRentalStations}
                    refreshVehicles={bikeRentalQuery}
                  />
                )
              case 'car-rental':
                return (
                  <VehicleRentalOverlay
                    {...namedLayerProps}
                    entities={carRentalStations}
                    refreshVehicles={carRentalQuery}
                  />
                )
              case 'park-and-ride':
                return <ParkAndRideOverlay {...namedLayerProps} />
              case 'stops':
                return <StopsOverlay {...namedLayerProps} />
              case 'micromobility-rental':
                return (
                  <VehicleRentalOverlay
                    {...namedLayerProps}
                    entities={micromobility}
                    refreshVehicles={rentalVehicleQuery}
                  />
                )
              case 'otp2-micromobility-rental':
                return (
                  <VehicleRentalOverlay
                    key={k}
                    {...namedLayerProps}
                    entities={scooters}
                    refreshVehicles={rentalVehicleQuery}
                  />
                )
              case 'otp2-bike-rental':
                return (
                  <VehicleRentalOverlay
                    key={k}
                    {...namedLayerProps}
                    entities={bikeStationsAndFloatingBikes}
                    refreshVehicles={bikeRentalQuery}
                  />
                )
              case 'otp2':
                // This must be a method that returns an array of JSX
                // as the base-map requires that every toggleable layer
                // is its own component, and not a subcomponent of another component
                return generateOTP2TileLayers(
                  overlayConfig.layers.map((l) => ({
                    ...l,
                    name: getLayerName(l, config, intl) || l.network || l.type
                  })),
                  vectorTilesEndpoint,
                  setLocation,
                  showViewStopInPopup && setViewedStop,
                  viewedRouteStops,
                  config.companies,
                  this.getEntityPrefix,
                  feeds,
                  closedStops
                )
              default:
                return null
            }
          })}
          {/* If set, custom overlays are shown if no active itinerary is shown or pending. */}
          {typeof getCustomMapOverlays === 'function' &&
            getCustomMapOverlays(!itinerary && !pending)}
          <NavigationControl
            position={
              overrideNavigationControlPosition ||
              navigationControlPosition ||
              'bottom-right'
            }
          />
        </BaseMap>
      </MapContainer>
    )
  }
}

// connect to the redux store

const mapStateToProps = (state) => {
  const activeSearch = getActiveSearch(state)
  const viewedRoute = state.otp?.ui?.viewedRoute?.routeId
  const activeNearbyFilters = state.otp?.ui?.nearbyView?.filters
  const nearbyFilters = state.otp.config?.nearbyView?.filters
  const nearbyViewerActive =
    state.otp.ui.mainPanelContent === MainPanelContent.NEARBY_VIEW

  const currentPositionError = state.otp.location.currentPosition.error

  const viewedRoutePatterns = Object.entries(
    state.otp?.transitIndex?.routes?.[viewedRoute]?.patterns || {}
  )
  const viewedRouteStops =
    viewedRoute && !nearbyViewerActive
      ? // Ensure we don't have duplicates
        Array.from(
          new Set(
            // Generate a list of every stop id the pattern stops at
            viewedRoutePatterns.reduce((acc, cur) => {
              // Convert pattern object to list of the pattern's stops
              return [...cur?.[1]?.stops.map((s) => s.id), ...acc]
            }, [])
          )
        )
      : null

  return {
    activeNearbyFilters,
    bikeRentalStations: state.otp.overlay.bikeRental.stations,
    carRentalStations: state.otp.overlay.carRental.stations,
    closedStops: state.otp.ui.stopClosures.closedStops,
    config: state.otp.config,
    currentPositionError,
    feeds: state.otp.transitIndex.feeds,
    itinerary: getActiveItinerary(state),
    mapConfig: state.otp.config.map,
    nearbyFilters,
    nearbyViewActive:
      state.otp.ui.mainPanelContent === MainPanelContent.NEARBY_VIEW,
    pending: activeSearch ? Boolean(activeSearch.pending) : false,
    query: state.otp.currentQuery,
    rentalVehicles: state.otp.overlay.vehicleRental.stations,
    viewedRouteStops
  }
}

const mapDispatchToProps = {
  bikeRentalQuery,
  carRentalQuery,
  findAreaStopAgencies,
  findFeeds,
  findStopTimesForStop,
  getCurrentPosition,
  getStopClosures,
  rentalVehicleQuery,
  setLocation,
  setMapPopupLocationAndGeocode,
  setViewedStop,
  updateOverlayVisibility
}

export default connect(
  mapStateToProps,
  mapDispatchToProps
)(injectIntl(withMap(DefaultMap)))

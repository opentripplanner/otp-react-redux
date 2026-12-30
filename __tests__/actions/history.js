import '../test-utils/mock-text-decoder'
import '../test-utils/mock-window-url'

import { handleBackButtonPress } from '../../lib/actions/ui'
import createOtpReducer from '../../lib/reducers/create-otp-reducer'

describe('trip history navigation', () => {
  const originalUrl = window.location.href
  beforeEach(() => {
    window.history.replaceState(null, '', '/?ui_activeSearch=earlier')
  })
  afterEach(() => {
    window.history.replaceState(null, '', originalUrl)
  })

  it.each(['later', null])(
    'restores the cached query when returning from %s',
    (activeSearchId) => {
      const reducer = createOtpReducer({})
      const query = { from: { name: 'A' }, time: '09:00', to: { name: 'B' } }
      let otp = {
        ...reducer(undefined, { type: '@@INIT' }),
        activeSearchId,
        currentQuery: activeSearchId
          ? { ...query, time: '10:00' }
          : { from: null, to: null },
        searches: {
          earlier: { query },
          later: { query: { ...query, time: '10:00' } }
        }
      }
      const dispatch = (action) => {
        otp = reducer(otp, action)
      }
      handleBackButtonPress()(dispatch, () => ({ otp }))
      expect(otp.activeSearchId).toBe('earlier')
      expect(otp.currentQuery).toEqual(query)
      expect(otp.currentQuery).not.toBe(query)
    }
  )

  it('leaves unsaved edits intact when the search ID is unchanged', () => {
    const otp = {
      activeSearchId: 'earlier',
      currentQuery: { time: '11:00' },
      searches: { earlier: { query: { time: '09:00' } } }
    }
    const dispatch = jest.fn()
    handleBackButtonPress()(dispatch, () => ({ otp }))
    expect(dispatch).not.toHaveBeenCalled()
  })
})
